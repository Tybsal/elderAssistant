from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
import asyncio
import base64
from sqlalchemy.orm import Session

from utils.security import get_current_user_id
from ai.agent.reader_agent import reader_agent
from utils.database import get_db
from ai.schema.mysql_schema import ReaderRecord

router = APIRouter(prefix="/api/reader", tags=["reader"])

class ReaderRequest(BaseModel):
    image_base64: str
    language: str = "zh"
    dialect: str = "standard"

class ReaderResponse(BaseModel):
    detected_type: str = "document"
    raw_text: str = ""
    summary: str
    key_points: list[str] = []
    risk_tips: list[str] = []
    audio_base64: str = ""
    message: str


@router.post("/analyze-image", response_model=ReaderResponse)
async def analyze_image(
    request: ReaderRequest,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """分析图片内容"""
    if not request.image_base64:
        raise HTTPException(status_code=400, detail="请提供图片")

    # 先执行识别，保证识别结果不会被数据库异常覆盖
    result = await asyncio.to_thread(reader_agent.analyze_image, request.image_base64)

    # 历史入库失败不影响主流程返回
    try:
        record = ReaderRecord(
            user_id=user_id,
            image_base64=request.image_base64,
            summary=result["summary"],
            language=request.language,
            dialect=request.dialect,
        )
        db.add(record)
        db.commit()
    except Exception:
        db.rollback()

    return ReaderResponse(
        detected_type=result.get("detected_type", "document"),
        raw_text=result.get("raw_text", ""),
        summary=result["summary"],
        key_points=result.get("key_points", []),
        risk_tips=result.get("risk_tips", []),
        audio_base64="",  # 暂时不生成音频
        message=result["message"]
    )

@router.post("/upload-image")
async def upload_image(
    file: UploadFile = File(...),
    user_id: int = Depends(get_current_user_id)
):
    """上传图片"""
    try:
        # 读取图片内容
        contents = await file.read()
        # 转换为base64
        image_base64 = base64.b64encode(contents).decode('utf-8')
        
        return {
            "success": True,
            "image_base64": image_base64,
            "message": "图片上传成功"
        }
    except Exception:
        raise HTTPException(status_code=500, detail="图片上传失败")
