# 掌上物业

基于当前计划书落地的课程项目，实现业主移动端、物业网页端、Express API 与 PostgreSQL 数据库。

## 技术栈

- 前端：React + Vite + lucide-react
- 后端：Node.js + Express
- 数据库：PostgreSQL 16
- 安全：JWT 鉴权、bcrypt 密码哈希、参数化查询、角色权限
- 并发控制：PostgreSQL 事务、`SELECT ... FOR UPDATE`、`version` 乐观锁

## 快速启动

1. 安装依赖

```bash
npm install
```

2. 启动 PostgreSQL

```bash
npm run db:start
```

项目默认将容器内 PostgreSQL 映射到宿主机 `55432`，用于避开本机可能已有的 `5432` PostgreSQL 服务。

3. 创建表结构并写入演示数据

```bash
npm run db:migrate
npm run db:seed
```

4. 启动前后端

```bash
npm run dev
```

前端地址：`http://127.0.0.1:5174`

后端地址：`http://localhost:4000/api/health`

## 演示账号

| 身份 | 账号 | 密码 |
| --- | --- | --- |
| 业主 | owner001 | 123456 |
| 物业 | staff001 | 123456 |

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run db:start` | 使用 Docker Compose 启动 PostgreSQL |
| `npm run db:migrate` | 执行 PostgreSQL 表结构迁移 |
| `npm run db:seed` | 写入演示账号和演示数据 |
| `npm run dev:server` | 启动 Express API |
| `npm run dev:client` | 启动 Vite 前端 |
| `npm run dev` | 同时启动前后端 |
| `npm test` | 运行 API 冒烟测试 |

## 已实现功能

- 业主注册、登录、个人资料维护
- 物业人员登录、个人资料维护
- 业主提交报修/报失和问题反馈
- 物业人员处理报修和反馈，处理时校验版本号避免并发覆盖
- 业主对已完成事项提交服务评价，数据库约束防止重复评价
- 物业发布通知广播、失物招领
- 业主查看通知、失物招领和处理进度
- 关键业务操作写入 `audit_logs`
