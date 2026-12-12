# Neon PostgreSQL 与数据库维护

[文档导航](README.md) · [环境变量](configuration.md) · [Vercel](vercel-deployment.md)

## 数据放在哪里

| 数据                                           | 保存位置                                     |
| ---------------------------------------------- | -------------------------------------------- |
| 公共词汇、语法、成语、汉字、考试与题库         | PostgreSQL 公共内容表                        |
| 用户、密码哈希、第三方绑定、会话、验证及限流   | PostgreSQL `public.hsk_*` 表                 |
| 掌握标记、收藏、笔记、错题、练习组、作文与设置 | `hsk_learning_progress` 的按用户 JSONB 文档  |
| 学习时段及计时状态                             | `hsk_study_sessions`、`hsk_study_time_state` |
| 头像文件                                       | Vercel Private Blob                          |
| 头像当前引用、文件路径、原名和保留状态         | `hsk_user.image` 与 `hsk_avatar_cleanup`     |

Neon 是线上 PostgreSQL 托管服务。本版使用标准 `pg` 驱动连接，认证运行在本网站的 Better Auth 中；不需要启用 Neon 托管 Auth、Shared Google keys 或 Realtime。控制台已有的 `neon_auth` schema 可以与本项目的 `public.hsk_*` 表共存，不要为此删除其他系统表。

## 创建项目与取得连接

1. 在 [Neon Console](https://console.neon.tech/)创建或选择项目。
2. 在 Connect 中选定正确的数据库、分支和角色。
3. 取得 pooled 连接供网站运行；另取得同一数据库/分支的 direct 连接供批量初始化使用。
4. 保留官方连接串中的 TLS 参数，不手动拼接或删掉密码。

Pooled 主机名通常带 `-pooler`。本项目网站读取 `DATABASE_URL`，不会仅因存在 `POSTGRES_URL` 等别名就自动改用它们。连接池原理及限制参考 [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)。

## 配置 `.env.cloud`

仅在该文件尚不存在时，从 `.env.cloud.example` 创建并编辑 `.env.cloud`。保留本地 `.env.local`。

```dotenv
DATABASE_URL=postgresql://YOUR_USER:YOUR_PASSWORD@ep-YOUR_ENDPOINT-pooler.YOUR_REGION.aws.neon.tech/YOUR_DATABASE?sslmode=require
DATABASE_DIRECT_URL=postgresql://YOUR_USER:YOUR_PASSWORD@ep-YOUR_ENDPOINT.YOUR_REGION.aws.neon.tech/YOUR_DATABASE?sslmode=require
PG_POOL_MAX=3
```

两个地址必须属于同一个数据库和分支。`DATABASE_DIRECT_URL` 由云端初始化辅助脚本使用；账号迁移脚本直接读取 `DATABASE_URL`。角色至少需要相应建表/更新权限，公共内容首次迁移还需要 `pg_trgm` 扩展权限。

## 新数据库：第一次初始化

先检查目标连接及已有内容数量：

```powershell
powershell -ExecutionPolicy Bypass -File .\setup-cloud-db.ps1 -CheckOnly
```

确认是目标库后初始化公共内容：

```powershell
powershell -ExecutionPolicy Bypass -File .\setup-cloud-db.ps1
```

该步骤执行公共 SQL 迁移和内容导入；有 direct URL 时使用它。导入使用稳定 ID upsert，会更新同 ID 的公共内容，可能耗时较长。它不会自动创建全部账号相关结构，因此继续执行：

```powershell
node --env-file=.env.cloud --import tsx scripts/migrate-accounts.ts --check
node --env-file=.env.cloud --import tsx scripts/migrate-accounts.ts
node --env-file=.env.cloud --import tsx scripts/migrate-accounts.ts --check
```

最后一次检查应没有待创建、待增加字段或待建索引项：

```json
{ "create": [], "alter": [], "indexes": [] }
```

云端辅助脚本末尾仍有早期 “Netlify” 提示文字；脚本操作的是标准 PostgreSQL，当前部署目标按 [Vercel 文档](vercel-deployment.md)处理，不需要另建 Netlify 站点。

## 已有数据库：更新结构

新增账号、计时或头像结构时，检查并执行账号迁移即可：

```powershell
node --env-file=.env.cloud --import tsx scripts/migrate-accounts.ts --check
node --env-file=.env.cloud --import tsx scripts/migrate-accounts.ts
node --env-file=.env.cloud --import tsx scripts/migrate-accounts.ts --check
```

已有词库无需为每次页面修改重新全量导入。CSS、导航、README 等改动不需要数据库迁移；公共资料 JSON 改动需要对应的内容导入。发布涉及数据库结构的新代码时，先对目标环境补齐兼容结构，再发布应用。

不要用默认加载 `.env.local` 的 `npm.cmd run db:accounts` 误操作云端目标；云端命令明确使用 `--env-file=.env.cloud`。

## 账号相关表

| 表名                    | 用途                                           |
| ----------------------- | ---------------------------------------------- |
| `hsk_user`              | 用户身份、邮箱验证状态、用户名、当前头像引用   |
| `hsk_session`           | 登录会话                                       |
| `hsk_account`           | 邮箱密码认证记录及 Google 绑定；密码以哈希保存 |
| `hsk_verification`      | 认证验证记录                                   |
| `hsk_rate_limit`        | 接口限流                                       |
| `hsk_learning_progress` | 按用户保存的学习文档与 revision                |
| `hsk_study_sessions`    | 学习时间区间                                   |
| `hsk_study_time_state`  | 计时 generation，阻止旧请求恢复已重置的历史    |
| `hsk_avatar_cleanup`    | 头像路径与历史保留状态、失败上传候选           |

认证库的结构由锁定版本 Better Auth 的迁移工具生成；学习记录、计时和头像表由 `scripts/migrate-accounts.ts` 维护。公共内容的 SQL 版本与校验和保存在 `schema_migrations`，不要手动改已应用迁移的内容。

## 可读头像路径更新

头像管理表包含：

| 字段                  | 作用                                       |
| --------------------- | ------------------------------------------ |
| `user_id` + `version` | 标识某个用户的一次上传版本                 |
| `not_before`          | 未完成候选最早可清理时间                   |
| `pathname`            | Blob 实际路径，避免改用户名后找不到图片    |
| `original_name`       | 上传时的文件名元数据                       |
| `retained`            | 成功头像保留标记，历史图不作为失败候选清理 |

迁移通过 `ADD COLUMN IF NOT EXISTS` 补齐后三项，并将当前被用户引用的已有版本标记为保留。新上传成功时，应用在同一事务内更新当前引用和保留标记。旧头像的原始文件名没有记录时不会凭空重建。

## 备份与恢复边界

- 网站 JSON 导出：个人学习记录备份，不含账号密码、OAuth 凭据、会话或图片文件。
- Neon 备份/恢复：数据库层面的结构与数据恢复；具体能力、保留期以项目当前套餐为准。
- Blob：图片文件单独保存；恢复 Neon 不会自动恢复被删除的 Blob 对象。

对生产库做结构或批量资料变更前，确认恢复方案与目标分支。测试和浏览器回归应使用本地库，不能为了验证功能把生产数据当测试夹具。停止本地数据库不会停止 Neon。

## 查看与排错

在 Neon Tables/SQL Editor 中选择正确分支、数据库及 `public` schema。若看到的是别的分支，账号表和数据可能不同。

| 现象                               | 检查                                          |
| ---------------------------------- | --------------------------------------------- |
| `relation hsk_user does not exist` | 是否在实际运行的库执行过账号迁移              |
| 缺 `pathname` / `retained` 字段    | 重新执行并检查账号迁移                        |
| 页面没有词汇                       | 公共内容是否导入；应用和初始化是否连接同一库  |
| 连接超时                           | 连接串、TLS、网络、数据库可用状态与连接池配置 |
| 本地账号在线上登录失败             | 本地与线上是不同账号库，不是自动同步          |

参考：[Neon 文档](https://neon.com/docs)、[连接池](https://neon.com/docs/connect/connection-pooling)。
