# GitHub 与 Vercel 部署

[文档导航](README.md) · [变量总表](configuration.md) · [Neon](neon-database.md) · [Google](google-oauth.md) · [SMTP](smtp.md) · [Blob](avatar-storage.md)

## 首次部署顺序

1. 将项目源码与 `package-lock.json` 保存到自己的 GitHub 仓库。
2. 准备 Neon：新库先导入公共内容，再执行账号迁移；已有库按需补迁移。
3. 在 Vercel 导入该 GitHub 仓库，选择 Next.js。
4. 将 Root Directory 指向真正包含 `package.json` 的目录；若仓库根目录就是本项目则保持根目录。
5. 配置 Production 环境变量和最终正式域名。
6. 在 Google Cloud 登记正式域名对应的 Origin 和 Redirect URI。
7. 配置 SMTP 发件能力，并连接 Vercel Private Blob。
8. 部署并完成真实用户验收。

Vercel 使用项目 Next.js 构建配置，构建命令为 `npm run build`，安装使用锁文件。Node.js 版本与本地保持兼容，推荐 24.x。**不要把 `start.ps1` 或 `npm run dev` 配置成 Vercel 的构建命令**；云端不运行本地 Embedded PostgreSQL。

## Production 环境变量

| 变量                                                                | 取值来源                                              |
| ------------------------------------------------------------------- | ----------------------------------------------------- |
| `DATABASE_URL`                                                      | 生产 Neon pooled URL                                  |
| `PG_POOL_MAX`                                                       | 按实例并发与数据库连接预算配置的小连接池              |
| `BETTER_AUTH_SECRET`                                                | 生产环境稳定的随机密钥，至少 32 字符                  |
| `BETTER_AUTH_URL`                                                   | 正式 HTTPS Origin，例如 `https://hskstudy.vercel.app` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`                         | 正式站使用的 Google Web 客户端                        |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | 已验证的发件服务                                      |
| `BLOB_STORE_ID` / 平台 Blob 连接配置                                | 已连接的 Private Blob store                           |

Vercel 在线运行时的 OIDC 凭据由平台管理，不把本地短期 token 固定复制为长期生产密钥。所有真实密钥都保存在 Vercel 私密配置中，不添加 `NEXT_PUBLIC_`。

变量增加或修改只对新部署生效，需要重新部署。参见 [Vercel 环境变量说明](https://vercel.com/docs/environment-variables)。

## 环境隔离

- **Production**：实际正式域名、生产数据库与正式邮件配置。
- **Preview**：若启用登录，另配准确的 URL、Google 回调和适当的测试数据库/Blob 连接。
- **Development**：用于 CLI 本地开发；拉取后只选择需要补入本地的值。

不能把正式站 `BETTER_AUTH_URL` 改成某个临时 Preview URL，再期待两个环境都正常认证。也不要把生产数据直接用于自动测试。

## 日常发布

本项目按维护者要求在 `main` 操作，不额外创建功能分支。先查看本地差异：

```powershell
git branch --show-current
git status --short
git diff
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

确认内容、运行验证并排除私密文件后，选择性提交实际需要发布的文件：

```powershell
# 按本次修改选择文件；下面仅示例文档更新
git add README.md docs
git commit -m "docs: organize setup, authentication and deployment guides"
git push origin main
```

示例提交命令只暂存文档，不会自动包含尚未提交的应用代码。页面功能发布时应逐项添加对应源文件，并检查 `git diff --cached`；不要把 `git add .` 当作无需检查的固定步骤。

若 Vercel 已关联仓库，且 Production Branch 为 `main`，推送该分支后通常会触发正式部署。到 Deployments 查看构建日志并等待 Ready；仅有本地 commit 还没有上传。Git 集成的触发方式以[官方说明](https://vercel.com/docs/git)及项目设置为准。

## 数据库与代码的发布关系

| 修改类型                   | 需要做什么                                 |
| -------------------------- | ------------------------------------------ |
| CSS、导航、布局、README    | 发布代码；通常不需要数据库迁移             |
| 账号、计时或头像表新增字段 | 先在目标 Neon 执行兼容迁移，再发布代码     |
| 公共学习资料 JSON          | 执行对应云端内容导入，并按需发布代码       |
| Google/SMTP 环境变量       | 更新 Vercel 配置，重新部署，再验收         |
| Blob 连接                  | 确认项目与环境关联，新部署获取平台连接变量 |

不要为普通页面更新重复全量导入公共内容，也不要把 `setup-cloud-db.ps1` 当作每次部署的构建脚本。

## 发布后验收

在正式域名的独立浏览器会话中检查：

1. `/login` 正常打开；手机底部导航与主要学习页面正常。
2. Google 授权成功回到正式站，回调无 mismatch。
3. 用自己可收信的邮箱注册，收到正式域名的验证链接并能登录。
4. 收藏、笔记、写作和学习时长刷新后仍能恢复。
5. 找回密码邮件可以收到并使用；改邮箱按旧、新邮箱两步完成。
6. 上传头像后，在 Blob 中找到新的压缩文件；更换后历史小头像保留。
7. 退出后重新登录；使用另一个账号确认记录隔离。

本地模拟测试不能证明真实 Google 授权、真实 SMTP 投递或手机 Safari 行为已通过，需要分别验收。

## 回退与运行排错

代码异常时，可在 Vercel 选择已知可用的部署进行回退，并检查运行时日志。回退代码不等于回退 Neon 数据、环境变量或 Blob 文件。已执行的新增字段迁移应与旧版本保持兼容，不因代码回退就删除表或历史图片。

遇到部署失败，先检查失败阶段：依赖安装、构建、环境变量、数据库运行请求或外部授权。常见问题见[维护指南](maintenance.md#常见问题)。

参考：[Vercel Git 部署](https://vercel.com/docs/git)、[环境变量](https://vercel.com/docs/environment-variables)。
