from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional
import asyncio

from utils.database import get_db
from ai.schema.mysql_schema import Contact
from utils.security import get_current_user_id
from ai.agent.contacts_agent import contacts_agent

router = APIRouter(prefix="/api/contacts", tags=["contacts"])

class ContactBase(BaseModel):
    name: str
    phone: str
    is_primary: bool = False
    avatar: str = ""

class ContactCreate(ContactBase):
    pass

class ContactUpdate(ContactBase):
    pass

class ContactResponse(ContactBase):
    id: int
    user_id: int

    class Config:
        from_attributes = True

class RecommendContactsResponse(BaseModel):
    recommendations: List[ContactResponse]
    message: str

@router.post("", response_model=ContactResponse)
async def create_contact(
    contact: ContactCreate,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """创建联系人"""
    # 检查是否已存在相同手机号的联系人
    existing_contact = db.query(Contact).filter(
        Contact.user_id == user_id,
        Contact.phone == contact.phone
    ).first()
    
    if existing_contact:
        raise HTTPException(status_code=400, detail="该手机号已存在")
    
    # 如果设置为主要联系人，先将其他联系人设为非主要
    if contact.is_primary:
        db.query(Contact).filter(
            Contact.user_id == user_id,
            Contact.is_primary == True
        ).update({"is_primary": False})
    
    db_contact = Contact(
        **contact.model_dump(),
        user_id=user_id
    )
    db.add(db_contact)
    db.commit()
    db.refresh(db_contact)
    
    return db_contact

@router.get("", response_model=List[ContactResponse])
async def get_contacts(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """获取联系人列表"""
    contacts = db.query(Contact).filter(Contact.user_id == user_id).all()
    return contacts

@router.get("/primary", response_model=Optional[ContactResponse])
async def get_primary_contact(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """获取主要联系人"""
    contact = db.query(Contact).filter(
        Contact.user_id == user_id,
        Contact.is_primary == True
    ).first()
    return contact

@router.put("/{contact_id}", response_model=ContactResponse)
async def update_contact(
    contact_id: int,
    contact: ContactUpdate,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """更新联系人"""
    db_contact = db.query(Contact).filter(
        Contact.id == contact_id,
        Contact.user_id == user_id
    ).first()
    
    if not db_contact:
        raise HTTPException(status_code=404, detail="联系人不存在")
    
    # 检查手机号是否与其他联系人重复
    if contact.phone != db_contact.phone:
        existing_contact = db.query(Contact).filter(
            Contact.user_id == user_id,
            Contact.phone == contact.phone,
            Contact.id != contact_id
        ).first()
        if existing_contact:
            raise HTTPException(status_code=400, detail="该手机号已存在")
    
    # 如果设置为主要联系人，先将其他联系人设为非主要
    if contact.is_primary:
        db.query(Contact).filter(
            Contact.user_id == user_id,
            Contact.is_primary == True,
            Contact.id != contact_id
        ).update({"is_primary": False})
    
    for key, value in contact.model_dump().items():
        setattr(db_contact, key, value)
    
    db.commit()
    db.refresh(db_contact)
    
    return db_contact

@router.delete("/{contact_id}")
async def delete_contact(
    contact_id: int,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """删除联系人"""
    db_contact = db.query(Contact).filter(
        Contact.id == contact_id,
        Contact.user_id == user_id
    ).first()
    
    if not db_contact:
        raise HTTPException(status_code=404, detail="联系人不存在")
    
    db.delete(db_contact)
    db.commit()
    
    return {"success": True, "message": "联系人已删除"}

@router.get("/recommend", response_model=RecommendContactsResponse)
async def recommend_contacts(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """推荐联系人"""
    # 获取所有联系人
    contacts = db.query(Contact).filter(Contact.user_id == user_id).all()
    
    if not contacts:
        return RecommendContactsResponse(
            recommendations=[],
            message="暂无联系人数据"
        )
    
    # 转换为字典格式
    contacts_list = [
        {
            "id": c.id,
            "name": c.name,
            "phone": c.phone,
            "is_primary": c.is_primary,
            "avatar": c.avatar,
            "user_id": c.user_id
        }
        for c in contacts
    ]
    
    # 使用contacts_agent推荐联系人
    result = await asyncio.to_thread(contacts_agent.recommend_contacts, contacts_list)
    
    # 转换推荐结果为ContactResponse格式
    recommendations = []
    for rec in result["recommendations"]:
        # 查找对应的数据库对象
        contact = db.query(Contact).filter(Contact.id == rec["id"]).first()
        if contact:
            recommendations.append(contact)
    
    return RecommendContactsResponse(
        recommendations=recommendations,
        message=result["message"]
    )
