from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
from api.chat.chat_router import router as chat_router
from api.system.login_router import router as auth_router
from api.system.contacts_router import router as contacts_router
from api.system.medication_router import router as medication_router
from api.system.help_router import router as help_router
from api.system.reader_router import router as reader_router
from ai.model.my_model import my_model
from utils.database import create_tables
from utils.logger import logger

app = FastAPI(title="老年辅助应用后端API", version="1.0.0")

# CORS配置
# 注意：allow_credentials=True 时，浏览器不接受通配符 "*"。
default_origins = ",".join([
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "http://localhost:19006",
    "http://127.0.0.1:19006",
])
allowed_origins = os.getenv("CORS_ALLOW_ORIGINS", default_origins)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in allowed_origins.split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(chat_router)
app.include_router(auth_router)
app.include_router(contacts_router)
app.include_router(medication_router)
app.include_router(help_router)
app.include_router(reader_router)

@app.on_event("startup")
async def startup_event():
    """启动事件"""
    try:
        create_tables()
        logger.info("数据库表创建成功")
    except Exception as e:
        logger.error(f"数据库表创建失败: {e}")

@app.get("/")
async def root():
    """根路径"""
    return {"message": "老年辅助应用后端API", "version": "1.0.0"}

@app.get("/health")
async def health_check():
    """健康检查"""
    return {"status": "healthy"}

@app.get("/health/ai")
async def health_ai():
    """AI链路健康检查"""
    result = my_model.health_check()
    return {
        "status": "healthy" if result.get("ok") else "unhealthy",
        **result
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
