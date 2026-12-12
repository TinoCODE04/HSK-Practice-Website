# 账号功能与上线步骤

2026-12-13：注册页增加输入时的用户名可用性检查。新头像按可读账号名与上传文件名主体保存，每次成功上传的小头像均保留。本地与 Neon 的 `hsk_avatar_cleanup` 已增加 pathname、original_name、retained 字段；旧路径继续兼容。新代码尚未推送或部署。

2026-12-11：本地实现已完成，Neon 六张账号相关表已创建，公共内容数量核对未变。代码尚未推送或发布；真实 SMTP 尚待用户配置，Google 真实授权待部署后由用户验证。

本版使用 **Next.js 中的 Better Auth 1.7.30 + node-postgres + Neon PostgreSQL**。不是 Neon 控制台的托管认证；原有 `neon_auth` 保留但本版不用。密码登录同时填写用户名、邮箱和本站密码，服务端核对用户名与邮箱属于同一账号后，再由认证库验证密码和邮箱验证状态。Google 登录首次成功时建立账号。相同邮箱不隐式合并：先用原方式登录，再到“设置与备份 → 我的账号”显式绑定 Google。

## 已实现的行为

- 注册：唯一用户名（大小写与全角归一化，3–24 字符）、唯一邮箱、10–128 字符密码与确认密码；密码由认证库加盐哈希。
- 注册用户名停止输入 350ms 后检查可用性，输入框下显示英文状态；旧请求取消，重复或格式错误时禁止提交。网络检查失败可继续提交，由服务端最终校验唯一性。登录不发送可用性查询。
- 英文登录/注册界面使用居中的直角矩形外框，桌面左右面板切换、手机单列表单；登录的用户名、邮箱和密码都必须填写正确。无需为此再次修改数据库结构。
- 各学习页面右上角统一使用圆形头像图标；弹出菜单显示姓名、邮箱，提供个人资料、账号设置、笔记与收藏、退出登录入口。顶部和菜单不再显示日常同步文案，保存失败的提示和重试仍保留。支持手机窄屏、键盘开关、Esc 关闭及焦点返回；退出仍先保存当前和待同步的笔记、作文，失败时取消退出。
- 个人资料 `/account`：修改唯一用户名，学习记录仍关联原用户 ID；更换邮箱需先确认旧邮箱、再验证新邮箱；修改 HSK 密码必须校验当前密码，并撤销其他会话。没有密码的 Google 账号可通过邮箱链接设置密码。失效链接会明确提示重新申请。
- 头像支持 JPG/PNG/WebP 原图不超过 10 MiB、1600 万像素，浏览器先居中裁为最长 256px 的 JPEG，原图不上传、不保留。服务端独立验证和重新编码后，只将小头像写入 Vercel Private Blob，`hsk_user.image` 保存带版本号的本站头像地址。读取需要同一账号会话，其他账号、旧版本及未登录请求不能读取。旧 data URI 和 Google 头像仍兼容，重新上传后使用 Blob；不会自动迁移旧头像。
- 邮箱验证后才能密码登录；重发验证、忘记密码、重置密码；重置后撤销旧会话。
- Google OAuth；Google 密码不会交给本站。Google 新账号得到独立唯一的内部用户名。
- 注册与重设密码页面提供英文实时强度条（Weak / Fair / Strong / Very strong）和简短建议。评分使用按需加载的 zxcvbn-ts 词典，在浏览器本地结合当前用户名、邮箱识别常见密码与模式；不会为评分上传密码。强度是辅助提示，注册仍要求 10–128 位，不新增强制字符组合规则。
- Google 解绑：在“我的账号 → 关联账号”点击“解除绑定”，输入当前 HSK 密码确认。必须先有已验证邮箱和可用的 HSK 密码登录方式；Google 账号尚无密码时，先通过“发送设置密码邮件”完成设置。解绑保留用户 ID、头像和学习记录，可再次显式绑定。操作要求近期登录，过期时需重新登录；不需要修改数据库结构或 Google Cloud 客户端。
- 持久 HttpOnly Cookie；正式站 Secure、SameSite=Lax；30 天滚动会话，活跃时续期。清 Cookie、重置密码或会话过期仍需重新登录。
- 数据库限流。用户名、密码不写日志。未配置认证或发件服务时显示明确状态。
- 个人词汇/语法/汉字/成语标记、收藏、笔记、练习、错题、作文、设置和最近位置统一随账号保存。保留原有 JSON 导出导入和明确确认后的个人记录重置。
- 不读取、不自动迁移、不删除旧匿名 IndexedDB 文档。新账号从空进度开始；不同账号不共享学习状态或内存笔记草稿。
- 编辑时保存失败保留输入；不同设备修改同一笔记/草稿时提示先复制再合并；普通不同字段更新读取最新文档再保存。退出前主动保存当前编辑器，失败则取消退出。
- 当前页面内尚未同步的笔记/作文可跨站内导航恢复；退出前也会尝试保存已离开页面的草稿。整页关闭或会话失效仍可能丢失未同步输入，因此遇到失败请保留页面并备份文字。

## 数据库

在 `public` 新增：`hsk_user`、`hsk_session`、`hsk_account`、`hsk_verification`、`hsk_rate_limit`、`hsk_learning_progress`。

认证结构由锁定版本 Better Auth 的 `getMigrations()` 生成并执行；`scripts/migrate-accounts.ts` 可重复运行，只补缺失结构。账号学习记录采用一用户一份经校验的 JSONB 文档，主键 `user_id` 外键关联 `hsk_user`；`revision` 用于并发校验。服务端从会话取得用户 ID；客户端 ownerId 只作为“账号没有切换”的前置条件，绝不作为查询权限。

当前单次保存限制 3 MiB。积累大量长笔记/作文时，未来可将大文档拆为按条记录的表和分页历史；超限会明确报错，不会声称保存成功。该实现每次变更会读取最新账号文档，适合目前个人学习规模。

### Private Blob 头像

创建 Private Blob store 并连接项目的 Production、Preview、Development。服务端 SDK 使用 `BLOB_STORE_ID` 与 Vercel 自动管理的 `VERCEL_OIDC_TOKEN`；本地通过已登录的 Vercel CLI 获取开发凭据。`.env.vercel-blob`、`.env.local` 和 `.vercel` 不提交。保留本地的 DATABASE_URL 和 BETTER_AUTH_URL，只补 Blob 连接变量。当前小头像上传走服务端，上传请求很小，不需要浏览器持有 Blob 凭据，也不需要客户端上传回调。

新对象路径为 `avatars/<上传时用户名>--<账号ID短摘要>/<安全化原文件名主体>--<唯一编号>.jpg`。账号名来自服务端会话对应账号；文件名去除路径和特殊控制字符，统一 JPEG 后缀。短摘要隔离不同账号，唯一编号防止同名覆盖。用户名之后修改，旧对象保持上传时的目录名，数据库记录实际路径，读取不受影响。旧对象原文件名未保存，无法恢复；旧哈希路径不自动重命名。Vercel 文件夹行不显示 Content Type / Size / Modified Date，进入文件夹后的具体文件行才显示，这由 Vercel 控制台决定。

`scripts/migrate-accounts.ts` 额外创建 `hsk_avatar_cleanup` 表，记录路径、原名和保留状态，不存图片内容。上传前写入候选；成功更新头像时，在同一数据库事务内将当前及上一张头像标记 retained。更换或移除头像仅更新当前展示引用，历史小头像保留在 Private Blob，网站旧版本 URL 仍不可读取。未成功上传或并发冲突产生的候选对象才参与清理；数据库写入结果不确定时，至少等待 10 分钟再核对。每账号每分钟最多 10 次写入或清理请求。

管理员可使用当前环境的数据库和对应 Blob 配置运行 `npm run avatars:cleanup`，只处理 retained=false、到期且不再被账号引用的失败上传候选，不扫描或删除历史小头像及其他 Blob 文件。保留的历史头像即使账号删除也不会由该命令自动清理；管理员仍可在 Vercel 管理。没有自动配置定时任务。

上线前运行 `node --env-file=.env.cloud --import tsx scripts/migrate-accounts.ts`，然后发布最新代码。新表不改动公共词库及已有账号记录。由于头像仅保存小图，Blob 中没有可供下载的原图。

### 本地启动

在 `HSK Website` 目录：

```powershell
npm ci
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

`start.ps1` 启动原有本地 PostgreSQL、补齐公共表、生成缺失的本地认证密钥、补齐账号表，然后开启开发预览。不会覆盖已有认证密钥。网址 `http://127.0.0.1:3000/login`；关闭网站按 Ctrl+C，数据库停止沿用 `node scripts/local-db.mjs stop`。

本地 `.env.local` 除原有数据库配置，还需填入 Google 和邮件变量。不要把线上 `BETTER_AUTH_URL` 复制成本地值。本地 Google OAuth 客户端额外允许：

- Origin：`http://127.0.0.1:3000`
- Redirect：`http://127.0.0.1:3000/api/auth/callback/google`

本地 PostgreSQL 和 Neon 是两个数据库，账号不会跨它们自动同步；不同设备访问同一线上站点才共用 Neon 账号。

### Neon 账号表初始化（无需再次导入词库）

使用已有被 Git 忽略的 `.env.cloud`：

```powershell
node --env-file=.env.cloud --import tsx scripts/migrate-accounts.ts --check
node --env-file=.env.cloud --import tsx scripts/migrate-accounts.ts
```

该脚本不修改环境文件，也不重置公共内容。不需要运行耗时的整库内容导入。正式迁移前可在 Neon Backup & Restore 查看恢复能力并自行备份重要数据。

## 你需要完成的邮件配置

Google OAuth 的 Client Secret 与邮件 SMTP 授权码是两回事。Google 登录不依赖 SMTP；邮箱密码注册与找回密码需要以下 5 项。

少量个人网站可以使用自己的 Gmail SMTP（受 Google 发信额度和账号政策约束，不适合作为大规模发件服务）：

1. 打开 Google 账号 → 安全性，开启两步验证。
2. 进入 https://myaccount.google.com/apppasswords ，创建应用专用密码，名称如 `HSK Study Mail`。部分学校/组织或高级保护账号不提供此选项，可改用其他 SMTP 服务。
3. 将生成的 16 位应用专用密码保存在本地/Vercel；不要使用普通 Google 登录密码，不要发到聊天或 GitHub。
4. 在 **Vercel → 当前项目 → Settings → Environment Variables** 的 Production 中添加：

| Key       | Value                          |
| --------- | ------------------------------ |
| SMTP_HOST | smtp.gmail.com                 |
| SMTP_PORT | 465                            |
| SMTP_USER | 你的完整 Gmail 地址            |
| SMTP_PASS | 应用专用密码，去掉显示用的空格 |
| MAIL_FROM | 与 SMTP_USER 相同的 Gmail 地址 |

也支持其他服务的 SMTP 587 + STARTTLS。发件人必须是服务允许的地址。Google 普通密码修改后应用专用密码可能失效，需要重新配置。

官方说明：https://support.google.com/accounts/answer/185833?hl=zh-Hans

## Vercel 与 Google 上线顺序

1. 确认 Neon 账号迁移成功。原有 DATABASE_URL、PG_POOL_MAX 继续使用。
2. 保留已配置的 GOOGLE_CLIENT_ID、GOOGLE_CLIENT_SECRET、BETTER_AUTH_SECRET，并确认 BETTER_AUTH_URL=`https://hskstudy.vercel.app`。密钥至少 32 字符，使用随机生成值。
3. 添加上述 5 个邮件变量。没有 SMTP 时 Google 仍可用，邮箱注册/登录与密码重置入口会显示服务未开放。
4. Google Cloud 的 Web OAuth Client：Origin=`https://hskstudy.vercel.app`，Redirect=`https://hskstudy.vercel.app/api/auth/callback/google`。
5. Google Auth Platform → Audience：测试模式中将自己的账号加入 Test users。对所有用户开放时按 Google 控制台完成发布与所需应用资料；不要一直只允许测试账号。
6. 提交并推送代码到已连接的 GitHub 仓库，由 Vercel 部署；新的环境变量须新部署才生效。Preview 如需登录，要独立配置对应网址与 Google 回调，不要把所有预览地址都当成正式域名。
7. 访问 `/login`，先测试 Google 登录，再测试邮箱注册→收邮件→验证→登录→收藏/笔记/写作→刷新→退出→另一浏览器再次登录。检查找回密码是否确实收到邮件。

启用 Neon 控制台的 Shared Google keys、Organizations、Realtime、OAuth provider 等都不是本方案的前提。不要为本版再建另一套托管账号。

## 验证命令与限制

```powershell
npm test
npm run typecheck
npm run build
npm run test:browser
node --env-file=.env.local --import tsx -e "process.env.HSK_ACCOUNT_TEST_DB=process.env.DATABASE_URL; await import('./tests/accounts.integration.test.ts')"
```

集成测试使用真实本地 PostgreSQL 和仅在测试中传入的邮件收集器，不向外发信。浏览器测试覆盖左右切换、手机单栏、注册、验证、登录、收藏笔记保存、刷新、会话撤销、未登录拒绝，以及文本冲突、延迟响应、保存失败后的导航和退出。Browser 插件在本会话不可用，因此使用现有 Playwright 与 Chrome。截图和报告默认保存到系统临时目录 `hsk-account-qa`。Google 的真实用户授权和 Gmail 的真实收发必须在提供实际凭据后由账号持有人完成；不应把测试收集邮件视为已验证真实 SMTP。
