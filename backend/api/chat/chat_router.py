from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional

router = APIRouter(prefix="/api/chat", tags=["chat"])

class ChatRequest(BaseModel):
    message: str
    user_id: Optional[int] = None

class ChatResponse(BaseModel):
    message: str
    response: str
    timestamp: str

@router.post("/send", response_model=ChatResponse)
async def send_message(request: ChatRequest):
    """发送聊天消息"""
    try:
        # 模拟聊天响应
        response_message = f"收到您的消息：{request.message}"
        
        import datetime
        timestamp = datetime.datetime.now().isoformat()
        
        return ChatResponse(
            message=request.message,
            response=response_message,
            timestamp=timestamp
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/history")
async def get_chat_history(user_id: int):
    """获取聊天历史"""
    # 模拟聊天历史
    history = [
        {
            "message": "你好",
            "response": "您好！有什么可以帮助您的吗？",
            "timestamp": "2024-01-01T00:00:00"
        }
    ]
    return {"history": history, "user_id": user_id}
