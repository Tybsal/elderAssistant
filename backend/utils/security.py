from datetime import datetime, timedelta
from jose import jwt, JWTError
from pydantic import BaseModel
from fastapi import HTTPException, Header
from typing import Optional
from sqlalchemy.orm import Session
from utils.database import get_db
from ai.schema.mysql_schema import VerificationCode
import hashlib
import os

SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key-change-me")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440

class TokenData(BaseModel):
    user_id: int
    sub: str

def hash_password(password: str) -> str:
    """使用SHA-256进行密码哈希"""
    # 组合密码和密钥以增加安全性
    combined = password + SECRET_KEY
    return hashlib.sha256(combined.encode()).hexdigest()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """验证密码"""
    # 组合密码和密钥以增加安全性
    combined = plain_password + SECRET_KEY
    hashed = hashlib.sha256(combined.encode()).hexdigest()
    return hashed == hashed_password

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def verify_token(token: str) -> TokenData:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        sub = payload.get("sub")
        return TokenData(user_id=user_id, sub=sub) if user_id and sub else None
    except JWTError:
        return None

def get_current_user_id(authorization: Optional[str] = Header(None)) -> int:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "未授权")
    token = authorization.split(" ")[1]
    data = verify_token(token)
    if not data:
        raise HTTPException(401, "无效token")
    return data.user_id

# ====================== 验证码数据库操作 ======================
def store_verification_code(phone: str, code: str, code_type: str, db: Session):
    # 性能优化：优先更新已有记录，避免先删后插两次写放大
    existing = db.query(VerificationCode).filter(
        VerificationCode.phone == phone,
        VerificationCode.code_type == code_type
    ).first()
    expire_at = datetime.utcnow() + timedelta(minutes=10)
    if existing:
        existing.code = code
        existing.is_used = False
        existing.expires_at = expire_at
    else:
        new_code = VerificationCode(
            phone=phone,
            code=code,
            code_type=code_type,
            is_used=False,
            expires_at=expire_at
        )
        db.add(new_code)
    db.commit()

def get_stored_verification_code(phone: str, code_type: str, db: Session):
    code = db.query(VerificationCode).filter(
        VerificationCode.phone == phone,
        VerificationCode.code_type == code_type,
        VerificationCode.is_used == False,
        VerificationCode.expires_at > datetime.utcnow()
    ).first()
    return code.code if code else None

def delete_verification_code(phone: str, code_type: str, db: Session):
    db.query(VerificationCode).filter(VerificationCode.phone == phone, VerificationCode.code_type == code_type).delete()
    db.commit()