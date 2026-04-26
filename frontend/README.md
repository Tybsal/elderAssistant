# Elder Assistant Frontend

移动端基于 `React Native + Expo`，负责登录注册、阅读器、健康用药、联系人与远程协助的用户交互。

## 当前功能（与代码一致）

- 登录/注册/验证码校验（页面内弹窗提示）
- 阅读器：拍照/相册识别、摘要展示、原文展示、语音播报
- 健康：药品识别回填、药品管理、提醒与库存预警
- 联系人：增删改查、主联系人、推荐联系人
- 远程协助：输入问题生成步骤并展示

## 快速启动

1. 安装依赖

```bash
npm install
```

2. 启动 Expo

```bash
npx expo start
```

3. 启动后端（必须）

- 参考 `../backend/README.md`

## 手机真机联调说明

前端会按以下优先级选择后端地址：

1. `EXPO_PUBLIC_API_BASE_URL`（你手动设置）
2. Expo 开发机局域网 IP（自动解析）
3. 回退地址（Android 模拟器 `10.0.2.2`，其他平台 `127.0.0.1`）

建议真机时显式配置：

```env
EXPO_PUBLIC_API_BASE_URL=http://你的电脑局域网IP:8000
```

## 目录建议关注

- `app/auth/*`：登录注册页
- `app/(tabs)/reader.tsx`：阅读器
- `app/(tabs)/health.tsx`：健康用药
- `app/(tabs)/contacts.tsx`：联系人
- `app/(tabs)/help.tsx`：远程协助
- `services/*`：接口、存储、音频、图片等能力封装

## 常见问题

- 手机端偶发 `Network request timed out`
  - 先确认后端在运行且手机与电脑同一局域网
  - 优先设置 `EXPO_PUBLIC_API_BASE_URL`
  - 避免后端被长耗时识图请求阻塞（后端已做线程池隔离）
- 验证码发送慢
  - 现版本已优化后端写入路径并增加前端超时提示
  - 若仍慢，优先检查局域网质量与数据库响应

## 关联文档

- 后端说明：`../backend/README.md`
- 模型路由与调优：`../backend/docs/model-routing.md`
