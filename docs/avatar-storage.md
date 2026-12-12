# 头像与 Vercel Private Blob

[文档导航](README.md) · [环境变量](configuration.md) · [Neon](neon-database.md)

## 当前保存策略

本项目按“只保存小头像”的方案实现：

1. 用户选择不超过 **10 MiB（界面显示 10 MB）** 的 JPG、PNG 或 WebP。
2. 浏览器检查尺寸，限制 1600 万像素，居中裁剪为最大 256×256 的 JPEG；不放大小图。
3. 原图留在浏览器，只上传压缩后的头像。
4. 服务端再次验证并重新编码，去除元数据，再写入 Private Blob。
5. Neon 保存当前头像的本站引用及文件路径等元数据。

浏览器接受原图的 10 MiB 与服务端处理上传的 2 MiB 上限不是同一个限制：正常流程发送的是很小的压缩结果，服务端还限制最终 data URI 不超过 96 KiB。直接绕过前端上传原图不会得到相同待遇。

**每次成功上传的小头像都会保留。** 更换头像只更新当前展示引用；“移除头像”清除当前展示，也保留已有成功文件。原始大图从未上传，无法从 Blob 下载恢复。

## 创建并连接存储

1. 在 Vercel 选择本项目，进入 Storage 创建 Blob Store。
2. 选择 **Private**。当前代码固定使用 `access: 'private'`，不要改用 Public store 期待同样的访问行为。
3. 按部署需求选择区域，并连接正确项目与环境；创建前核对区域，因为后续调整受平台限制。
4. 在 Projects/Connections 确认连接对象、环境与变量前缀。本项目使用默认 `BLOB` 前缀。
5. 使用平台提供的 OIDC 连接配置，并在连接后创建新部署。

当前 SDK 支持 OIDC；应用按默认环境读取 `BLOB_STORE_ID` 及平台 OIDC 身份。平台可能同时提供 `BLOB_WEBHOOK_PUBLIC_KEY`，保留原值。头像走服务端上传，不需要照抄通用客户端上传回调代码。

参考：[Private Storage](https://vercel.com/docs/vercel-blob/private-storage)、[Blob OIDC](https://vercel.com/changelog/vercel-blob-now-supports-oidc-authentication)。

## 本地开发连接

项目已在 `package.json` 锁定 `@vercel/blob`，新安装正常执行 `npm.cmd ci` 即可，无需每次重新安装 SDK。

先备份现有本地环境文件，再关联 Vercel 项目：

```powershell
$hskEnvBackup = ".env.local.backup-" + (Get-Date -Format "yyyyMMdd-HHmmss")
Copy-Item -LiteralPath ".env.local" -Destination $hskEnvBackup

npx.cmd vercel@latest login
npx.cmd vercel@latest link
npx.cmd vercel@latest env pull .env.vercel-blob
```

确认 CLI 选择的是本项目和所属团队。`link` 可能更新本地 OIDC 配置；`env pull` 的变量取决于项目连接及环境覆盖。

在编辑器中比较 `.env.vercel-blob` 与 `.env.local`，只补入需要的 Blob 连接变量，例如 `BLOB_STORE_ID`、`BLOB_WEBHOOK_PUBLIC_KEY`、`VERCEL_OIDC_TOKEN`；保留本地数据库 URL、本地认证 URL 和原有 SMTP/Google 配置。不要直接用整份云端文件覆盖本地文件。

如果拉取不到 Blob 变量，检查 store 是否连接了正确项目、当前拉取环境是否有该连接、前缀是否仍为 `BLOB`。OIDC 是短期凭据，失效后需要通过 CLI 刷新并更新本地配置，再重启应用。线上平台身份由 Vercel 管理，不将本地 token 长期固定到 Production。

`.env.vercel-blob` 本身不会被 Next.js 自动加载，单独存在这个文件不代表头像已接通。参考 [Vercel CLI env](https://vercel.com/docs/cli/env)。

传统 `BLOB_READ_WRITE_TOKEN` 属于 SDK 的另一种认证模式；使用时需确认为同一 Private store 的合法服务端凭据。当前推荐按已连接项目的 OIDC 路径配置，不把 token 放进浏览器或仓库。

## 文件命名与查找

新头像路径示例：

```text
avatars/
├── TinoTino--a1b2c3d4e5f6/
│   ├── 猫咪照片--上传唯一编号1.jpg
│   └── 新头像--上传唯一编号2.jpg
└── Friend--0a1b2c3d4e5f/
    └── 旅行照片--上传唯一编号3.jpg
```

实际版本编号为 UUID。账号目录由服务器读取用户资料生成，带账号 ID 的短摘要；文件名使用原文件名的安全化主体，统一为 `.jpg`，并追加唯一编号防止同名覆盖。路径/控制字符会被清理，长名称会截短，原文件名元数据另存于数据库。

查找方式：Vercel → Storage → 对应 Blob store → Manage Blobs → `avatars/` → 用户目录。也可按文件路径前缀搜索。

文件夹只是按路径分组，Vercel 的文件夹行没有 Content Type、Size、Modified Date。点击进入用户目录，具体 `.jpg` 文件行才有这些信息。这个控制台显示方式不由 HSK 代码决定。[官方文件夹说明](https://vercel.com/docs/vercel-blob#folders-and-slashes)

更改用户名后，旧头像继续保存在上传时的目录名下，数据库中的实际路径保证其仍可读取。旧哈希目录不自动改名；过去没有记录的原文件名无法准确恢复，已经删除的旧图也不会因升级而重新出现。

## 隐私与读取

`hsk_user.image` 保存 `/api/account/avatar?v=<UUID>` 形式的本站地址。服务端使用当前登录用户 ID 查询对应路径，并要求版本是该用户当前展示版本。未登录请求、其他账号和旧展示版本不能通过该接口读取。

历史文件保留在 Private Blob，管理员可以在 Vercel 控制台管理；当前没有面向用户的历史头像相册或回滚入口。直接在浏览器打开 Private Blob 的原始 URL 失败并不代表图片丢失，它通常需要经过授权读取。

## 历史保留与失败候选清理

`hsk_avatar_cleanup` 同时登记对象路径与保留状态：

- 上传前登记候选，给未确定结果至少 10 分钟的核对时间。
- 成功保存当前头像时，同一事务将相关成功版本标记为 `retained=true`。
- 更换/移除不清除成功历史；并发失败或不确定的未完成候选才进入核对清理。
- 清理时对账号及候选加锁，再检查当前引用和保留状态，避免旧查询结果误删新保留文件。

管理员在**与待清理对象对应的数据库和 Blob 环境**中，可执行：

```powershell
# 本地环境
npm.cmd run avatars:cleanup

# 云端环境：需该进程同时具有正确 store 的有效 Blob 凭据
node --env-file=.env.cloud --import tsx scripts/cleanup-avatars.ts
```

`.env.cloud.example` 只有数据库字段；云端清理命令不会凭空获得 Blob 授权。需在私密配置中补齐相应存储凭据，或在已获得正确平台身份的环境执行。

清理脚本只处理登记的到期、未保留且非当前引用的对象，不扫描删除全部 Blob。没有自动创建定时任务。成功历史即使原账号删除也不会由此命令自动清理；如管理员手动删除文件或设置平台生命周期规则，需要自行评估对保留策略的影响。

## 验收与常见问题

| 现象                         | 检查                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------ |
| 头像显示但 Blob 中没有新文件 | 是否查看了正确 store、用户目录；Google 外部头像和旧 data URI 没有自动迁入 Blob |
| `403` / token expired        | 本地刷新 OIDC，确认 store ID、项目与权限一致                                   |
| 缺 `pathname` / `retained`   | 在当前数据库执行账号迁移                                                       |
| 选择原图超过 10 MB           | 先缩小文件；另检查像素上限与图片格式                                           |
| 更换后只看到一张旧图         | 确认是运行新版保留策略的部署，查看上传时用户名目录；旧代码曾删除的文件无法恢复 |
| 存储占用增长                 | 成功历史按要求保留，会持续累计；在 Vercel 查看实际用量及当前套餐               |

空间、操作次数、流量及计费以 [Vercel 当前使用与计费说明](https://vercel.com/docs/vercel-blob/usage-and-pricing)为准，文档不固定承诺免费容量或价格。
