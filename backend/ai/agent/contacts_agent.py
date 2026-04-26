from ai.model.my_model import my_model
import os

class ContactsAgent:
    def __init__(self):
        self.model = my_model
        # 联系人推荐：纯文本排序/推荐，使用轻量文本模型提升响应速度
        self.model_name = os.getenv("MODEL_CONTACTS", "qwen-turbo")
        self.prompt = """你是一个联系人推荐助手。
请严格按照以下要求生成内容：
1. 分析用户的联系人列表
2. 根据联系频率、关系亲密度等因素推荐最可能需要联系的人
3. 只返回推荐的联系人列表，格式为：姓名:手机号
4. 不添加任何多余的解释"""
    
    def recommend_contacts(self, contacts: list) -> dict:
        # 准备联系人数据
        contacts_str = "\n".join([f"{c['name']}: {c['phone']}" for c in contacts])
        
        full_prompt = f"{self.prompt}\n\n联系人列表：\n{contacts_str}\n\n请推荐最可能需要联系的人（最多3个）："
        content = self.model.call(
            full_prompt,
            model_name=self.model_name,
            # 推荐场景：低温、短输出，减少延迟
            temperature=0.2,
            max_tokens=180,
            timeout_s=float(os.getenv("CONTACTS_TIMEOUT_SECONDS", "15")),
        )
        
        # 解析推荐结果
        if not content or "无" in content:
            return {
                "recommendations": contacts[:3] if contacts else [],
                "message": "暂无推荐"
            }
        
        # 简单返回前3个联系人作为推荐
        recommendations = contacts[:3]
        
        return {
            "recommendations": recommendations,
            "message": "推荐成功"
        }


contacts_agent = ContactsAgent()
