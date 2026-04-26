from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class SendCodeRequest(BaseModel):
    phone: str = Field(..., min_length=11, max_length=11, description="手机号")
    type: str = Field(default="register", description="验证码类型")

class SendCodeResponse(BaseModel):
    success: bool
    message: str
    code: Optional[str] = None

class VerifyCodeRequest(BaseModel):
    phone: str = Field(..., min_length=11, max_length=11, description="手机号")
    code: str = Field(..., min_length=6, max_length=6, description="验证码")

class UserLogin(BaseModel):
    phone: str = Field(..., min_length=11, max_length=11, description="手机号")
    password: str = Field(..., min_length=6, max_length=6, description="密码")

class UserCreate(BaseModel):
    phone: str = Field(..., min_length=11, max_length=11, description="手机号")
    code: str = Field(..., min_length=6, max_length=6, description="验证码")
    password: str = Field(..., min_length=6, max_length=6, description="密码")

class ChangePasswordRequest(BaseModel):
    phone: Optional[str] = Field(None, min_length=11, max_length=11, description="手机号")
    old_password: str = Field(..., min_length=6, max_length=6, description="原密码")
    new_password: str = Field(..., min_length=6, max_length=6, description="新密码")

class UserResponse(BaseModel):
    id: int
    phone: str
    nickname: str
    avatar: Optional[str] = None
    has_password: bool
    created_at: Optional[datetime] = None

class AuthResponse(BaseModel):
    success: bool
    message: str
    token: Optional[str] = None
    user_info: Optional[UserResponse] = None

class UpdateNicknameRequest(BaseModel):
    nickname: str = Field(..., min_length=1, max_length=50, description="新昵称")
