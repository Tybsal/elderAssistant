# Elder Assistant Backend

后端基于 `FastAPI + SQLAlchemy + MySQL`，提供认证、阅读器、健康用药、联系人、远程协助等 API。

## 快速启动

1. 安装依赖

```bash
pip install -r requirements.txt
```

2. 配置环境变量（`backend/.env`）

- 数据库：`DATABASE_USER`、`DATABASE_PASSWORD`、`DATABASE_HOST`、`DATABASE_PORT`、`DATABASE`
- 模型：`OPENAI_API_KEY`、`OPENAI_API_BASE`、`MODEL_NAME`、`MODEL_READER`、`MODEL_MEDICATION`、`MODEL_CONTACTS`、`MODEL_HELP`
- 超时：`MODEL_REQUEST_TIMEOUT_SECONDS` 及各功能超时项

3. 启动服务

```bash
python main.py
```

默认监听：`http://127.0.0.1:8000`

## 核心接口分组

- `api/system/login_router.py`：登录、注册、验证码、用户信息
- `api/system/reader_router.py`：阅读器识图
- `api/system/medication_router.py`：药品识别与管理
- `api/system/contacts_router.py`：联系人管理与推荐
- `api/system/help_router.py`：远程协助步骤生成

## 当前性能策略

- AI 请求支持全局与按功能超时配置
- 文本类智能体（联系人/帮助）已收敛 `max_tokens` 以提升速度
- 路由层 AI 调用已改为 `asyncio.to_thread(...)`，避免长耗时任务阻塞登录/验证码等轻接口

## 健康检查

- `GET /health`：服务存活
- `GET /health/ai`：模型链路探活

## 数据持久化（MySQL）

已按用户维度落库：

- `users`
- `verification_codes`
- `contacts`
- `medications`
- `medication_intakes`
- `reader_records`
- `help_records`

## 常见问题

- 手机端偶发超时
  - 优先确认前端是否指向正确局域网地址
  - 检查后端是否运行中及 MySQL 连接是否稳定
- 发验证码慢
  - 当前版本已优化验证码写入路径（更新优先，减少写放大）
  - 可结合数据库索引与网络质量继续排查
- 长文识别慢
  - 调整 `READER_OCR_TIMEOUT_SECONDS` 与 `READER_ANALYSIS_TIMEOUT_SECONDS`
  - 参考 `docs/model-routing.md` 选择更快模型或更低 token

## 关键文档

- 模型路由与调优：`docs/model-routing.md`
