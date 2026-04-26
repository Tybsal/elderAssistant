from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import os
from pathlib import Path


def _load_env_file() -> None:
    """
    轻量加载 backend/.env（仅在系统环境未设置对应变量时生效）。
    避免因为未显式导入 dotenv 导致始终走默认配置。
    """
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if not env_path.exists():
        return

    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_env_file()

# 强制使用 MySQL：不再允许 SQLite 回退。
DATABASE_URL = os.getenv("DATABASE_URL")
if DATABASE_URL:
    if not DATABASE_URL.startswith("mysql+pymysql://"):
        raise RuntimeError("仅支持 MySQL 连接串（mysql+pymysql://...）")
else:
    db_driver = os.getenv("DATABASE_DRIVER", "mysql").lower()
    if db_driver != "mysql":
        raise RuntimeError("DATABASE_DRIVER 仅支持 mysql")

    database_user = os.getenv("DATABASE_USER", "root")
    database_password = os.getenv("DATABASE_PASSWORD", "")
    database_host = os.getenv("DATABASE_HOST", "127.0.0.1")
    database_port = os.getenv("DATABASE_PORT", "3306")
    database_name = os.getenv("DATABASE", "elderHelp")
    DATABASE_URL = (
        f"mysql+pymysql://{database_user}:{database_password}"
        f"@{database_host}:{database_port}/{database_name}"
    )

engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_recycle=3600)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    """获取数据库会话"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def create_tables():
    """创建数据库表"""
    from ai.schema.mysql_schema import Base as MySQLBase
    MySQLBase.metadata.create_all(bind=engine)
