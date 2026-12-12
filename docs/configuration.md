# 环境变量与系统配置

[文档导航](README.md) · [本地开发](local-development.md) · [Vercel 部署](vercel-deployment.md)

## 环境边界

| 配置位置           | 用途                                   | 典型数据库                  |
| ------------------ | -------------------------------------- | --------------------------- |
| `.env.local`       | Next.js 本地开发、本地迁移/导入与验证  | 本机 PostgreSQL             |
| `.env.cloud`       | 手动运行云端检查、迁移和内容初始化脚本 | Neon                        |
| `.env.vercel-blob` | Vercel CLI 拉取变量的临时比较文件      | 不直接作为 Next.js 默认配置 |
| Vercel Production  | 正式站构建及服务端运行                 | 生产 Neon 分支              |
| Vercel Preview     | 可选预览环境，需独立配置域名和回调     | 建议隔离测试分支            |
| Vercel Development | CLI 本地开发所拉取的配置               | 根据本地配置策略决定        |

`.env.cloud` 不会被普通 `next dev` 自动作为云端配置加载；云端命令通过 `node --env-file=.env.cloud ...` 明确指定文件。`.env.vercel-blob` 也不会自动启用 Blob，需要将所需连接变量补入 `.env.local`。

本地与线上连接不同数据库时，账号、密码和学习记录各自独立。Cookie 也与访问域名关联。上线代码不会把本机数据库文件上传到 Neon。

## 变量总表

| 名称                      | 是否需要                  | 说明                                                                         |
| ------------------------- | ------------------------- | ---------------------------------------------------------------------------- |
| `DATABASE_URL`            | 必需                      | 应用实际使用的 PostgreSQL 连接；本地由助手生成，线上使用 Neon pooled URL     |
| `PG_POOL_MAX`             | 可选                      | 每个应用实例的 pg 连接池上限，代码默认 5；云端初始化示例为 3，按实际并发调整 |
| `BETTER_AUTH_SECRET`      | 必需                      | 随机认证密钥，至少 32 字符；同一运行环境保持稳定                             |
| `BETTER_AUTH_URL`         | 必需的部署配置            | 网站完整 Origin，本地 `http://127.0.0.1:3000`，线上为正式 HTTPS 域名         |
| `GOOGLE_CLIENT_ID`        | Google 登录需要           | Google Cloud Web OAuth 客户端 ID                                             |
| `GOOGLE_CLIENT_SECRET`    | Google 登录需要           | 与上述 ID 配套的客户端密钥                                                   |
| `SMTP_HOST`               | 邮箱登录需要              | 例如 `smtp.gmail.com`                                                        |
| `SMTP_PORT`               | 邮箱登录需要              | 仅支持 `465` 或 `587`                                                        |
| `SMTP_USER`               | 邮箱登录需要              | 发件服务认证账号，例如完整 Gmail 地址                                        |
| `SMTP_PASS`               | 邮箱登录需要              | SMTP 凭据；Gmail 使用应用专用密码                                            |
| `MAIL_FROM`               | 邮箱登录需要              | SMTP 服务允许的发件地址；Gmail 常用与 `SMTP_USER` 相同的地址                 |
| `BLOB_STORE_ID`           | 推荐的 Blob OIDC 模式需要 | 连接项目的 Private Blob store ID                                             |
| `VERCEL_OIDC_TOKEN`       | Blob OIDC 模式需要        | Vercel 管理的短期身份凭据；本地由 CLI 刷新，线上由平台提供                   |
| `BLOB_WEBHOOK_PUBLIC_KEY` | 平台连接变量              | 保留平台生成值；当前头像走服务端上传，不自行编造回调密钥                     |
| `DATABASE_DIRECT_URL`     | 云端批量初始化可选        | 供 `cloud-db.mjs` 优先使用的直连地址，必须与 pooled URL 属于同一分支和数据库 |

`DATABASE_DIRECT_URL` 不是应用运行时的自动候补变量，`migrate-accounts.ts` 也只读取 `DATABASE_URL`。若迁移必须走直连，应在专用迁移环境中明确将 `DATABASE_URL` 设为相应直连地址。

所有密码、私钥和数据库连接都放在服务端环境变量中，不添加 `NEXT_PUBLIC_` 前缀，也不写入浏览器代码。

## 本地配置示例

下面仅展示字段形态，不能直接用占位值启动。使用本地助手时保留它生成的 `DATABASE_URL` 与认证密钥：

```dotenv
DATABASE_URL=postgresql://hsk:YOUR_LOCAL_DATABASE_PASSWORD@127.0.0.1:54329/hsk_study
PG_POOL_MAX=5
BETTER_AUTH_SECRET=YOUR_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
BETTER_AUTH_URL=http://127.0.0.1:3000

GOOGLE_CLIENT_ID=YOUR_CLIENT_ID.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=YOUR_GOOGLE_CLIENT_SECRET

SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=sender@example.com
SMTP_PASS=YOUR_SMTP_APP_PASSWORD
MAIL_FROM=sender@example.com
```

Google 与 SMTP 可按需配置，但要实际使用对应登录方式必须补齐整组变量。头像变量按 [Blob 文档](avatar-storage.md)获取。

## URL 一致性

| 场景               | `BETTER_AUTH_URL`             | Google 回调                                            |
| ------------------ | ----------------------------- | ------------------------------------------------------ |
| 本地               | `http://127.0.0.1:3000`       | `http://127.0.0.1:3000/api/auth/callback/google`       |
| 本项目正式域名示例 | `https://hskstudy.vercel.app` | `https://hskstudy.vercel.app/api/auth/callback/google` |

更换正式域名时，同时更新 Better Auth URL、Google Origin/Redirect 和邮件链接来源，再重新部署。不同协议、主机名、端口或路径都可能导致回调失败。

## 功能是否已启用

浏览器可访问 `/api/account/config` 查看 `configured`、`google`、`email` 布尔状态。该接口只检查所需配置是否存在，不会证明 Google 凭据有效、数据库可连接或 SMTP 确实可送达。最终仍要完成一次真实注册/授权和收信验收。

当前代码只有五项 SMTP 变量全部存在时才启用邮箱密码功能；Google 两项变量独立判断。Google 登录不依赖 SMTP。没有邮件能力的 Google 账号不能依靠邮件完成设密码、改邮箱或解绑前置步骤。

## 凭据维护

1. 真实配置只保存在被忽略的本地环境文件及 Vercel 环境变量中。
2. `BETTER_AUTH_SECRET` 不要在每次启动时重新生成；轮换可能使已有签名链接和会话失效。
3. 本地改变量后重启应用；Vercel 改变量后创建新部署。
4. 拉取云端变量时先写临时文件，逐项比较，避免覆盖本地数据库和本地域名。
5. 若凭据泄露，先在对应服务撤销/轮换，再更新环境与部署；仅删除 GitHub 当前文件不等于从历史中移除泄露内容。

Vercel/Neon 集成可能另外生成 `POSTGRES_*`、`PGHOST`、`NEON_AUTH_*`、`AWS_*` 等变量。本应用数据库驱动直接读取 `DATABASE_URL`，认证由 Better Auth 实现；不要只因控制台出现其他字段就再配置一套认证或删除其他集成仍使用的值。

参考：[Vercel 环境变量](https://vercel.com/docs/environment-variables)、[Vercel CLI 环境变量](https://vercel.com/docs/cli/env)。
