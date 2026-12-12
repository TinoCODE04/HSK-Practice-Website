# Netlify连接线上PostgreSQL

> 历史方案：本文件保留早期 Netlify 部署记录，不再作为当前账号版的配置入口。当前网站使用 Vercel + Neon + Better Auth + Private Blob，请阅读[Neon 数据库维护](neon-database.md)、[Vercel 部署](vercel-deployment.md)及[账号配置](google-oauth.md)。下面关于匿名浏览器记录及无需认证模块的旧描述不适用于当前版本。

网站与数据库分别部署。GitHub包含程序和公共内容JSON，不包含本机PostgreSQL集群或连接密码。本项目可以直接使用标准PostgreSQL连接串，无需pgAdmin、Supabase、额外ORM或登录模块。这里采用Neon托管PostgreSQL，保留现有pg驱动。

## 1. 创建数据库并取得连接串

登录 https://console.neon.tech ，创建项目，例如 `hsk-study`。在项目的 **Connect** 中选定同一个分支、数据库和角色，复制两种完整连接串：

- 打开 **Connection pooling**：供Netlify网站使用，Neon主机名通常含 `-pooler`。
- 关闭 **Connection pooling**：供建表和批量导入使用。

两条地址必须指向同一分支和数据库。保留控制台给出的TLS参数，例如 `sslmode=require`。不要手动删除密码或拼接地址，也不要在聊天、GitHub或网站前端代码中公开连接串。

## 2. 在电脑上初始化线上资料

在 `HSK Website` 目录，把 `.env.cloud.example` 复制为 `.env.cloud`。仅在新文件填写实际值，不覆盖本机 `.env.local`：

```dotenv
DATABASE_URL=在这里粘贴完整的连接池地址
DATABASE_DIRECT_URL=在这里粘贴同一数据库的完整直连地址
PG_POOL_MAX=3
```

`.env.cloud` 已被Git忽略；示例文件不含实际凭据，可以提交。

先检查连接，再初始化：

```powershell
powershell -ExecutionPolicy Bypass -File .\setup-cloud-db.ps1 -CheckOnly
powershell -ExecutionPolicy Bypass -File .\setup-cloud-db.ps1
```

第二条命令会在指定的线上库执行迁移、导入公共内容并输出数量。网络传输可能需要几分钟。现有建表迁移和内容导入可重复执行，使用稳定ID更新，不重置任何浏览器个人记录。不会修改本机 `.env.local` 或停止本机数据库。云端辅助脚本拒绝回环地址和未启用TLS的连接，并隐藏输出中的连接串及密码。

网站连接池地址导入后至少应看到词汇5400条、考试指南3个、成语130条；其他内容也会输出数量。如果数据库缺少建立 `pg_trgm` 扩展权限，迁移会报错，应使用该项目数据库所有者角色执行。

等效Node命令：

```powershell
node --env-file=.env.cloud scripts/cloud-db.mjs
node --env-file=.env.cloud scripts/cloud-db.mjs --import
```

## 3. 配置Netlify

打开对应项目的 **Project configuration → Environment variables**，设置：

| 名称           | 值                         |
| -------------- | -------------------------- |
| `DATABASE_URL` | 上面复制的完整连接池连接串 |
| `PG_POOL_MAX`  | `3`                        |

确保Production部署可用，作用域包含Functions（使用默认全部作用域也可）。数据库密码变量只在Netlify的服务端环境变量中保存；不要使用 `NEXT_PUBLIC_DATABASE_URL`。`DATABASE_DIRECT_URL` 不必配置到网站，只用于电脑上的初始化。

提交并推送需要发布的代码与内容，然后在Netlify的Deploys重新部署。网站无需运行Windows的 `start.ps1`；Netlify构建Next.js，数据库已经由上一步单独初始化。不要把本机启动脚本放进Netlify构建命令。

## 4. 验证

访问 https://practicehsk.netlify.app/api/catalog?type=summary 。成功时是包含 `data` 的JSON，词汇和其他模块可读取。如果仍为503，在Netlify查看对应服务端Function日志，区分缺少配置、连接超时、TLS、权限或表未建立。不要把包含密码的完整连接串贴到日志或聊天中。

上线后的笔记和掌握记录依然保存在浏览器。`127.0.0.1:3000` 与 `practicehsk.netlify.app` 是不同网站地址，不会自动共享个人记录；可在本机导出JSON，再到线上导入。

## 本次验证与待办

辅助脚本的参数、拒绝本机地址、独立直连配置与凭据隐藏测试已通过；使用本机配置运行云端脚本时正确拒绝连接，未改动本机数据。真实云端建库、导入及Netlify连通性仍需要用户账户和实际连接配置，不能称为已完成。

官方参考（2026-12-06核对）：[Neon获取连接串](https://neon.com/docs/connect/connect-from-any-app)、[Neon连接池](https://neon.com/docs/connect/connection-pooling)、[Netlify环境变量](https://docs.netlify.com/build/environment-variables/overview/)。
