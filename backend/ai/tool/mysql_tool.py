from sqlalchemy.orm import Session
from utils.database import SessionLocal
from ai.schema.mysql_schema import User, Contact, Medication

def mysql_tool(query_type: str, **kwargs):
    """MySQL工具"""
    db = SessionLocal()
    try:
        if query_type == "user_exists":
            phone = kwargs.get("phone")
            user = db.query(User).filter(User.phone == phone).first()
            return f"用户存在: {user is not None}"
        
        elif query_type == "get_contacts":
            user_id = kwargs.get("user_id")
            contacts = db.query(Contact).filter(Contact.user_id == user_id).all()
            return f"联系人数量: {len(contacts)}"
        
        elif query_type == "get_medications":
            user_id = kwargs.get("user_id")
            medications = db.query(Medication).filter(Medication.user_id == user_id).all()
            return f"药物数量: {len(medications)}"
        
        else:
            return "未知查询类型"
    except Exception as e:
        return f"数据库查询失败: {str(e)}"
    finally:
        db.close()
