# 模型路由说明（Model Routing）

本文档用于说明后端不同功能使用的模型、配置方式与调优建议。

## 1. 功能与模型映射

- 阅读器图片分析：`MODEL_READER`（默认 `qwen-vl-plus`）
  - 代码位置：`ai/agent/reader_agent.py`
- 药品图片识别：`MODEL_MEDICATION`（默认 `qwen-vl-plus`）
  - 代码位置：`ai/agent/medication_agent.py`
- 联系人推荐：`MODEL_CONTACTS`（默认 `qwen-turbo`）
  - 代码位置：`ai/agent/contacts_agent.py`
- 远程协助步骤：`MODEL_HELP`（默认 `qwen-turbo`）
  - 代码位置：`ai/agent/help_agent.py`

默认回退逻辑：

- 若未设置功能专属模型（如 `MODEL_READER`），则回退到 `MODEL_NAME`。

## 2. 环境变量配置

在 `backend/.env` 配置：

```env
# 默认模型（未单独配置时回退到此值）
MODEL_NAME="qwen3.5-plus"
# 阅读器图片分析模型（视觉模型）
MODEL_READER="qwen-vl-plus"
# 药品识别模型（视觉模型，偏结构化提取）
MODEL_MEDICATION="qwen-vl-plus"
# 联系人推荐模型（文本轻量模型）
MODEL_CONTACTS="qwen-turbo"
# 远程协助步骤生成模型（文本轻量模型）
MODEL_HELP="qwen-turbo"

OPENAI_API_KEY="你的密钥"
OPENAI_API_BASE="https://dashscope.aliyuncs.com/compatible-mode/v1"
```

## 3. 参数策略（当前实现）

- 阅读器：`temperature=0.3`, `max_tokens=800`
- 药品识别：`temperature=0.1`, `max_tokens=600`
- 联系人推荐：`temperature=0.2`, `max_tokens=300`
- 远程协助：`temperature=0.2`, `max_tokens=400`

参数在各 Agent 内调用 `my_model.call(...)` 时传入。

## 4. 为什么要分模型

- 图片任务（阅读器、药品识别）需要视觉理解能力，适合多模态模型。
- 文本任务（联系人推荐、远程协助）用轻量文本模型更快、成本更低。
- 共用单一重模型通常会增加平均延迟，尤其是纯文本接口。

## 5. 运行与验证

1. 修改 `.env` 后重启后端。
2. 访问 `GET /health/ai` 查看模型链路状态。
3. 分别调用：
   - `POST /api/reader/analyze-image`
   - `POST /api/medication/analyze-image`
   - `GET /api/contacts/recommend`
   - `POST /api/help/generate-steps`
4. 对比响应时间与返回质量。

## 6. 常见问题排查

- 提示未配置密钥：检查 `OPENAI_API_KEY`。
- 全部接口都走模拟结果：通常是密钥、网关或模型名不可用。
- 图片任务效果差：确认请求体里确实有 `image_base64`。
- 某一功能变慢：优先下调该功能 `max_tokens`，其次更换更轻模型。

## 7. 维护建议

- 新增 Agent 时，优先定义独立模型变量（如 `MODEL_XXX`）。
- 先保证“可用”，再做“速度/成本”调优。
- 避免在代码中硬编码密钥；统一走 `.env`。
