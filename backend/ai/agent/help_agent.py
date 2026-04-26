from ai.model.my_model import my_model
import os

class HelpAgent:
    def __init__(self):
        self.model = my_model
        # 远程协助：纯文本步骤生成，使用轻量文本模型
        self.model_name = os.getenv("MODEL_HELP", "qwen-turbo")
        self.prompt = """你是一个帮助老年人使用手机的专属AI助手。
请严格按照以下要求生成内容：
1. 仅针对用户的手机操作需求，生成口语化、步骤化的操作指引
2. 每一步不超过20个字，只用中文，无任何专业术语
3. 格式要求：纯步骤列表，每行一个步骤，不加序号
4. 只返回步骤，不添加任何多余的解释、问候语
5. 必须精准匹配老年人的操作习惯，步骤简单易懂"""
    
    def generate_steps(self, user_input: str) -> dict:
        full_prompt = f"{self.prompt}\n\n用户需求：{user_input}"
        content = self.model.call(
            full_prompt,
            model_name=self.model_name,
            # 步骤类输出：低温控制稳定性和可读性
            temperature=0.2,
            max_tokens=220,
            timeout_s=float(os.getenv("HELP_TIMEOUT_SECONDS", "15")),
        )
        
        # 解析步骤
        steps = [step.strip() for step in content.split('\n') if step.strip()]
        
        if not steps:
            steps = ["无法生成步骤，请稍后重试"]
            message = "AI服务暂时不可用"
        else:
            message = "生成成功"
        
        return {
            "steps": steps,
            "message": message
        }


help_agent = HelpAgent()
