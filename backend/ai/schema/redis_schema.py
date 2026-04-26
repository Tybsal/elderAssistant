class RedisKeys:
    """Redis键名定义"""
    
    @staticmethod
    def verification_code(phone: str, code_type: str = "register") -> str:
        """验证码键"""
        return f"verify_code:{code_type}:{phone}"
    
    @staticmethod
    def user_token(user_id: int) -> str:
        """用户Token键"""
        return f"user_token:{user_id}"
    
    @staticmethod
    def user_session(user_id: int) -> str:
        """用户会话键"""
        return f"user_session:{user_id}"
    
    @staticmethod
    def rate_limit(phone: str) -> str:
        """发送验证码频率限制键"""
        return f"rate_limit:send_code:{phone}"

class RedisConfig:
    """Redis配置"""
    
    # 验证码过期时间（秒）
    CODE_EXPIRE_SECONDS = 300
    
    # Token过期时间（秒）
    TOKEN_EXPIRE_SECONDS = 86400
    
    # 会话过期时间（秒）
    SESSION_EXPIRE_SECONDS = 86400
    
    # 频率限制（秒）
    RATE_LIMIT_SECONDS = 60
