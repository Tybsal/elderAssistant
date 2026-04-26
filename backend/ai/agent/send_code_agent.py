import random
from typing import Optional


class SendCodeAgent:
    def __init__(self):
        self.code_pattern = "\\d{6}"

    def generate_verification_code(self) -> str:
        """生成6位数字验证码"""
        return str(random.randint(100000, 999999))

    def validate_phone(self, phone: str) -> bool:
        """验证手机号格式"""
        if not phone or len(phone) != 11:
            return False
        if not phone.startswith('1'):
            return False
        if not phone.isdigit():
            return False
        return True

    def analyze_send_code_request(self, phone: str, request_type: str = "register") -> dict:
        """分析发送验证码请求"""
        analysis = {
            "phone_valid": self.validate_phone(phone),
            "request_type": request_type,
            "risk_level": "low",
            "recommendation": "允许发送"
        }

        if not analysis["phone_valid"]:
            analysis["risk_level"] = "high"
            analysis["recommendation"] = "拒绝发送，手机号格式错误"

        return analysis

    def generate_response(self, success: bool, message: str, code: Optional[str] = None) -> dict:
        """生成响应"""
        return {
            "success": success,
            "message": message,
            "code": code
        }


send_code_agent = SendCodeAgent()