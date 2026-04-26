from ai.model.my_model import my_model
import os

class MedicationAgent:
    def __init__(self):
        self.model = my_model
        # 用药识别：药盒图片+结构化提取，使用视觉模型
        self.model_name = os.getenv("MODEL_MEDICATION", os.getenv("MODEL_NAME", "qwen-vl-plus"))
        self.prompt = """
你是一个药品信息提取专家，需要从药盒图片中提取以下信息：
1. 药品名称
2. 有效期（格式：YYYY-MM-DD）
3. 每次服用剂量
4. 每日服用次数
5. 总数量

请严格按照以下JSON格式返回结果，不要添加任何多余的解释：
{
  "name": "药品名称",
  "expiryDate": "有效期，格式YYYY-MM-DD，若不可见可为空",
  "dosagePerTime": "每次服用剂量，例如1片或5ml",
  "timesPerDay": 数字,
  "totalCount": 数字
}
"""

    def analyze_medication(self, image_base64: str) -> dict:
        """分析药物图片并提取信息"""
        try:
            full_prompt = f"{self.prompt}\n\n请分析这张药盒图片的内容。"
            content = self.model.call(
                full_prompt,
                image_base64=image_base64,
                model_name=self.model_name,
                # 药品字段提取：低温保证 JSON 稳定性
                temperature=0.1,
                max_tokens=450,
                timeout_s=float(os.getenv("MEDICATION_TIMEOUT_SECONDS", "30")),
            )
            
            # 容错解析：去掉可能的代码块和前后缀
            import re
            json_str = re.sub(r'^[\s\S]*?({[\s\S]*})[\s\S]*$', r'\1', content)
            json_str = json_str.replace('```json', '').replace('```', '').strip()
            
            import json
            result = json.loads(json_str)
            
            return {
                "success": True,
                "data": result,
                "message": "药品信息提取成功"
            }
        except Exception as e:
            # 降级方案：返回默认值
            return {
                "success": False,
                "data": {
                    "name": "未知药品",
                    "expiryDate": "",
                    "dosagePerTime": "",
                    "timesPerDay": 1,
                    "totalCount": 0
                },
                "message": f"分析失败: {str(e)}"
            }

medication_agent = MedicationAgent()