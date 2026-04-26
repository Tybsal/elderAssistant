import redis
import os

# Redis配置
REDIS_HOST = os.getenv('REDIS_HOST', '127.0.0.1')
REDIS_PORT = int(os.getenv('REDIS_PORT', '6379'))
REDIS_DB = int(os.getenv('REDIS_DB', '0'))
REDIS_PASSWORD = os.getenv('REDIS_PASSWORD', '')

# Redis客户端
redis_client = redis.Redis(
    host=REDIS_HOST,
    port=REDIS_PORT,
    db=REDIS_DB,
    password=REDIS_PASSWORD if REDIS_PASSWORD else None,
    decode_responses=True
)

def redis_set_tool(key: str, value: str, expire: int = 3600):
    """设置Redis值"""
    try:
        redis_client.setex(key, expire, value)
        return f"Redis设置成功: {key}"
    except Exception as e:
        return f"Redis设置失败: {str(e)}"

def redis_get_tool(key: str):
    """获取Redis值"""
    try:
        value = redis_client.get(key)
        return f"Redis获取成功: {value}"
    except Exception as e:
        return f"Redis获取失败: {str(e)}"

def redis_delete_tool(key: str):
    """删除Redis值"""
    try:
        redis_client.delete(key)
        return f"Redis删除成功: {key}"
    except Exception as e:
        return f"Redis删除失败: {str(e)}"
