from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List
from datetime import datetime
import asyncio

from utils.database import get_db
from ai.schema.mysql_schema import Medication, MedicationIntake
from utils.security import get_current_user_id
from ai.agent.medication_agent import medication_agent

router = APIRouter(prefix="/api/medication", tags=["medication"])

class MedicationBase(BaseModel):
    name: str
    dosage: str
    frequency: str
    start_date: str
    end_date: str
    reminder_time: str
    stock: int
    image_url: str = ""

class MedicationCreate(MedicationBase):
    pass

class MedicationUpdate(MedicationBase):
    pass

class MedicationResponse(MedicationBase):
    id: int
    user_id: int
    is_low_stock: bool

    class Config:
        from_attributes = True

class MedicationIntakeCreate(BaseModel):
    medication_id: int
    intake_time: str

class MedicationIntakeResponse(BaseModel):
    id: int
    medication_id: int
    intake_time: datetime

    class Config:
        from_attributes = True

class MedicationAnalyzeRequest(BaseModel):
    image_base64: str
    language: str = "zh"
    dialect: str = "standard"

class MedicationAnalyzeResponse(BaseModel):
    name: str
    expiryDate: str
    dosagePerTime: str
    timesPerDay: int
    totalCount: int
    success: bool
    message: str

@router.post("", response_model=MedicationResponse)
async def create_medication(
    medication: MedicationCreate,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """创建药物"""
    db_medication = Medication(
        **medication.model_dump(),
        user_id=user_id
    )
    db.add(db_medication)
    db.commit()
    db.refresh(db_medication)
    
    # 计算是否低库存
    db_medication.is_low_stock = db_medication.stock < 5
    
    return db_medication

@router.get("", response_model=List[MedicationResponse])
async def get_medications(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """获取药物列表"""
    medications = db.query(Medication).filter(Medication.user_id == user_id).all()
    
    # 计算是否低库存
    for med in medications:
        med.is_low_stock = med.stock < 5
    
    return medications

@router.put("/{medication_id}", response_model=MedicationResponse)
async def update_medication(
    medication_id: int,
    medication: MedicationUpdate,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """更新药物"""
    db_medication = db.query(Medication).filter(
        Medication.id == medication_id,
        Medication.user_id == user_id
    ).first()
    
    if not db_medication:
        raise HTTPException(status_code=404, detail="药物不存在")
    
    for key, value in medication.model_dump().items():
        setattr(db_medication, key, value)
    
    # 计算是否低库存
    db_medication.is_low_stock = db_medication.stock < 5
    
    db.commit()
    db.refresh(db_medication)
    
    return db_medication

@router.delete("/{medication_id}")
async def delete_medication(
    medication_id: int,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """删除药物"""
    db_medication = db.query(Medication).filter(
        Medication.id == medication_id,
        Medication.user_id == user_id
    ).first()
    
    if not db_medication:
        raise HTTPException(status_code=404, detail="药物不存在")
    
    db.delete(db_medication)
    db.commit()
    
    return {"success": True, "message": "药物已删除"}

@router.post("/intake", response_model=MedicationIntakeResponse)
async def record_intake(
    intake: MedicationIntakeCreate,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """记录药物摄入"""
    # 验证药物是否存在且属于当前用户
    db_medication = db.query(Medication).filter(
        Medication.id == intake.medication_id,
        Medication.user_id == user_id
    ).first()
    
    if not db_medication:
        raise HTTPException(status_code=404, detail="药物不存在")
    
    db_intake = MedicationIntake(
        medication_id=intake.medication_id,
        intake_time=datetime.fromisoformat(intake.intake_time)
    )
    db.add(db_intake)
    db.commit()
    db.refresh(db_intake)
    
    return db_intake

@router.get("/intake/{medication_id}", response_model=List[MedicationIntakeResponse])
async def get_intake_history(
    medication_id: int,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """获取药物摄入历史"""
    # 验证药物是否存在且属于当前用户
    db_medication = db.query(Medication).filter(
        Medication.id == medication_id,
        Medication.user_id == user_id
    ).first()
    
    if not db_medication:
        raise HTTPException(status_code=404, detail="药物不存在")
    
    intakes = db.query(MedicationIntake).filter(
        MedicationIntake.medication_id == medication_id
    ).order_by(MedicationIntake.intake_time.desc()).all()
    
    return intakes

@router.post("/analyze-image", response_model=MedicationAnalyzeResponse)
async def analyze_medication_image(
    request: MedicationAnalyzeRequest,
    user_id: int = Depends(get_current_user_id)
):
    """分析药物图片"""
    try:
        result = await asyncio.to_thread(medication_agent.analyze_medication, request.image_base64)
        
        return MedicationAnalyzeResponse(
            name=result["data"]["name"],
            expiryDate=result["data"]["expiryDate"],
            dosagePerTime=result["data"]["dosagePerTime"],
            timesPerDay=result["data"]["timesPerDay"],
            totalCount=result["data"]["totalCount"],
            success=result["success"],
            message=result["message"]
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"分析失败: {str(e)}")
