# Elder Assistant

面向老年用户的移动端辅助应用，当前采用前后端分离架构：

- 前端：`frontend`（React Native + Expo）
- 后端：`backend`（FastAPI + MySQL + 多模型路由）

## 你现在能做什么

- 登录注册、验证码校验
- 阅读器拍照/相册识别、摘要与原文朗读
- 药品拍照识别与提醒管理
- 联系人管理与推荐
- 远程协助步骤生成

## 启动顺序（推荐）

1. 启动后端（见 `backend/README.md`）
2. 启动前端（见 `frontend/README.md`）
3. 先访问后端健康接口：
   - `GET /health`
   - `GET /health/ai`
4. 在前端完成登录后再联调各功能

## 手机端联调关键点

- 手机和电脑要在同一局域网
- 前端建议设置：

```env
EXPO_PUBLIC_API_BASE_URL=http://你的电脑局域网IP:8000
```

避免默认地址在网络切换后失效导致 `Network request timed out`。

## 近期清理与稳定化

- 已移除“选择方言”相关前端入口与无效组件，统一普通话播报
- 清理了部分未使用的代码与导出
- AI 路由改为线程池执行，避免长耗时请求阻塞登录/验证码
- 验证码写入逻辑优化为更新优先，降低数据库写放大

## 详细文档

- 前端：`frontend/README.md`
- 后端：`backend/README.md`
- 模型路由：`backend/docs/model-routing.md`
