from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
import asyncio

from utils.security import get_current_user_id
from ai.agent.help_agent import help_agent
from utils.database import get_db
from ai.schema.mysql_schema import HelpRecord

router = APIRouter(prefix="/api/help", tags=["help"])

class HelpRequest(BaseModel):
    user_input: str

class HelpResponse(BaseModel):
    steps: list
    message: str

@router.post("/generate-steps", response_model=HelpResponse)
async def generate_help_steps(
    request: HelpRequest,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user_id)
):
    """生成帮助步骤"""
    if not request.user_input.strip():
        raise HTTPException(status_code=400, detail="请输入你的需求")
    
    try:
        # 使用help_agent生成步骤
        result = await asyncio.to_thread(help_agent.generate_steps, request.user_input)

        record = HelpRecord(
            user_id=user_id,
            user_input=request.user_input,
            steps="\n".join(result.get("steps", [])),
            message=result.get("message", ""),
        )
        db.add(record)
        db.commit()

        return HelpResponse(**result)
    except Exception as e:
        # 降级方案：返回模拟数据
        mock_steps = [
            "打开手机主屏幕",
            "找到并点击设置图标",
            "在设置中找到相关选项",
            "按照提示完成操作"
        ]
        fallback = HelpResponse(
            steps=mock_steps,
            message="AI服务暂时不可用，返回默认步骤"
        )
        record = HelpRecord(
            user_id=user_id,
            user_input=request.user_input,
            steps="\n".join(mock_steps),
            message=fallback.message,
        )
        db.add(record)
        db.commit()
        return fallback
