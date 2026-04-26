from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.orm import Session
from typing import Optional
from pydantic import BaseModel

from ai.schema.mysql_schema import User
from api.schema.login_schema import (
    SendCodeRequest, SendCodeResponse,
    VerifyCodeRequest,
    UserLogin, UserCreate, ChangePasswordRequest,
    AuthResponse, UpdateNicknameRequest, UserResponse
)
from ai.agent.send_code_agent import send_code_agent
from utils.database import get_db
from utils.security import (
    hash_password,
    verify_password,
    create_access_token,
    verify_token,
    get_stored_verification_code,
    store_verification_code,
    delete_verification_code
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

async def get_current_user_id(authorization: Optional[str] = Header(None)) -> int:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="未授权")
    token = authorization.split(" ")[1]
    token_data = verify_token(token)
    if not token_data:
        raise HTTPException(status_code=401, detail="无效的token")
    return token_data.user_id

# ====================== 发送验证码 ======================
@router.post("/send-code", response_model=SendCodeResponse)
async def send_verification_code(request: SendCodeRequest, db: Session = Depends(get_db)):
    # 快速校验，避免不必要的后续处理
    phone = request.phone.strip()
    if not phone or len(phone) != 11 or not phone.isdigit() or not phone.startswith("1"):
        return send_code_agent.generate_response(False, "请输入正确的手机号")

    analysis = send_code_agent.analyze_send_code_request(request.phone, request.type)
    if not analysis["phone_valid"]:
        return send_code_agent.generate_response(False, "请输入正确的手机号")

    if request.type == "register":
        existing_user = db.query(User).filter(User.phone == phone).first()
        if existing_user:
            return send_code_agent.generate_response(False, "该手机号已注册")

    # 生成并保存验证码
    code = send_code_agent.generate_verification_code()
    store_verification_code(phone, code, request.type, db=db)

    print(f"\n【真实验证码】手机号：{phone} → {code}\n")

    return send_code_agent.generate_response(True, "验证码已发送", code)

# ====================== 验证验证码 ======================
@router.post("/verify-code")
async def verify_code(request: VerifyCodeRequest, db: Session = Depends(get_db)):
    stored_code = get_stored_verification_code(request.phone, "register", db=db)
    if stored_code and stored_code == request.code:
        return {"success": True, "message": "验证码正确"}
    return {"success": False, "message": "验证码错误"}

# ====================== 注册（最终修复版） ======================
@router.post("/register", response_model=AuthResponse)
async def register(request: UserCreate, db: Session = Depends(get_db)):
    # 从数据库取真实验证码
    stored_code = get_stored_verification_code(request.phone, "register", db=db)

    print(f"\n【注册校验】前端输入：{request.code}")
    print(f"【注册校验】数据库存储：{stored_code}\n")

    # 真实校验
    if not stored_code or stored_code != request.code:
        raise HTTPException(status_code=400, detail="验证码错误")

    # 检查用户是否已注册
    existing_user = db.query(User).filter(User.phone == request.phone).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="该手机号已注册")

    # 创建用户
    password_hash = hash_password(request.password)
    user = User(
        phone=request.phone,
        password_hash=password_hash,
        nickname=f"用户{request.phone[-4:]}",
        has_password=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # 生成token
    token = create_access_token(data={"sub": request.phone, "user_id": user.id})

    # 销毁验证码
    delete_verification_code(request.phone, "register", db=db)

    return AuthResponse(
        success=True,
        message="注册成功",
        token=token,
        user_info=UserResponse(
            id=user.id,
            phone=user.phone,
            nickname=user.nickname,
            avatar=user.avatar,
            has_password=user.has_password,
            created_at=user.created_at
        )
    )

# ====================== 登录 ======================
@router.post("/login", response_model=AuthResponse)
async def login(request: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.phone == request.phone).first()
    if not user:
        return AuthResponse(success=False, message="用户不存在")
    if not verify_password(request.password, user.password_hash):
        return AuthResponse(success=False, message="密码错误")

    token = create_access_token(data={"sub": request.phone, "user_id": user.id})
    return AuthResponse(
        success=True,
        message="登录成功",
        token=token,
        user_info=UserResponse(
            id=user.id,
            phone=user.phone,
            nickname=user.nickname,
            avatar=user.avatar,
            has_password=user.has_password,
            created_at=user.created_at
        )
    )

# ====================== 以下代码不变 ======================
@router.post("/change-password", response_model=AuthResponse)
async def change_password(
    request: ChangePasswordRequest,
    db: Session = Depends(get_db),
    authorization: Optional[str] = Header(None)
):
    if not authorization or not authorization.startswith("Bearer "):
        return AuthResponse(success=False, message="登录已失效，请重新登录")

    token = authorization.split(" ")[1]
    token_data = verify_token(token)
    if not token_data:
        return AuthResponse(success=False, message="登录已失效，请重新登录")

    user_id = token_data.user_id
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return AuthResponse(success=False, message="用户不存在")
    if not verify_password(request.old_password, user.password_hash):
        return AuthResponse(success=False, message="原密码错误")
    user.password_hash = hash_password(request.new_password)
    db.commit()
    return AuthResponse(success=True, message="密码修改成功")

@router.post("/logout")
async def logout(user_id: int = Depends(get_current_user_id)):
    return {"success": True, "message":"退出成功"}

@router.get("/user-info", response_model=UserResponse)
async def get_user_info(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    return UserResponse(
        id=user.id,
        phone=user.phone,
        nickname=user.nickname,
        avatar=user.avatar,
        has_password=user.has_password,
        created_at=user.created_at
    )

@router.put("/nickname", response_model=UserResponse)
async def update_nickname(
    request: UpdateNicknameRequest,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    user.nickname = request.nickname
    db.commit()
    db.refresh(user)
    return UserResponse(
        id=user.id,
        phone=user.phone,
        nickname=user.nickname,
        avatar=user.avatar,
        has_password=user.has_password,
        created_at=user.created_at
    )