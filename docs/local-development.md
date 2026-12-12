# 本地开发、启动与停止

[文档导航](README.md) · [环境变量](configuration.md) · [故障排查](maintenance.md#常见问题)

## 运行约定

- 在 `HSK Website` 仓库根目录执行命令，不是在它的父目录。
- 推荐 Node.js 24.x；安装依赖使用 `npm.cmd ci`，保持与 `package-lock.json` 一致。
- Windows PowerShell 示例使用 `npm.cmd`；在其他终端可按平台使用 `npm`。
- 本地网址固定为 `http://127.0.0.1:3000`；不要随意切换到 `localhost` 或其他端口，否则 Cookie、Google 回调与验证链接可能不匹配。
- 本地数据库：`127.0.0.1:54329`，数据库 `hsk_study`；密码由脚本随机生成。

## 首次安装

如尚未获取仓库，可先克隆自己的仓库地址：

```powershell
git clone "YOUR_REPOSITORY_URL" "HSK Website"
Set-Location -LiteralPath ".\HSK Website"
npm.cmd ci
```

首次使用项目自带的数据库：

```powershell
npm.cmd run db:start
npm.cmd run auth:setup-local
```

`db:start` 在 `.local-db/` 创建并启动 PostgreSQL。仅当 `.env.local` 不存在时写入本地连接；已有环境文件不会自动改成本地连接。`auth:setup-local` 追加缺失的 `BETTER_AUTH_SECRET` 和本地 `BETTER_AUTH_URL`，保留已有非空值。

如果已有 `.env.local`，先确认其中 `DATABASE_URL` 确实指向你要使用的本地库。不要直接覆盖它，也不要将示例占位密码当作脚本生成的真实密码。

随后编辑 `.env.local`，按需补齐：

1. [SMTP](smtp.md)：启用邮箱密码注册、验证与找回密码。
2. [Google OAuth](google-oauth.md)：启用 Continue with Google。
3. [Private Blob](avatar-storage.md)：启用上传头像。

网站需要至少一种已配置的登录方式。只启动数据库与页面，不会自动得到可用的发件服务或 Google 客户端。

## 日常启动

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

脚本按顺序执行：

1. 启动或复用本地 PostgreSQL。
2. 执行公共内容 SQL 迁移。
3. 补齐缺失的本地认证配置。
4. 执行账号、学习时段和头像元数据迁移。
5. 导入/更新公共学习资料。
6. 运行 Next.js 开发服务，监听 `127.0.0.1:3000`。

打开 <http://127.0.0.1:3000>。终端需要保持运行；首次打开某个页面可能需要等待编译。页面代码、组件与 CSS 保存后自动更新。`-Development` 仍可用，但默认模式已经是开发模式。

`start.ps1` 会对 `.env.local` 指定的库执行迁移和内容导入，因此本地文件应连接本地库。它不是日常操作 Neon 生产数据的入口。

## 正常停止

1. 在运行网站的终端按 `Ctrl+C`。
2. 不再使用本地数据库时执行：

```powershell
node .\scripts\local-db.mjs stop
```

等价命令：

```powershell
npm.cmd run db:stop
```

停止服务不会删除账号或学习记录。`.local-db/cluster` 是真实数据库文件，不能把删除该目录当作停止或排错步骤。

## 强制释放 3000 端口

先查看监听者：

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue |
  Select-Object LocalAddress, LocalPort, OwningProcess
```

确认占用进程属于本项目；只有正常退出无效时才执行：

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue |
  Select-Object -ExpandProperty OwningProcess -Unique |
  ForEach-Object { taskkill /PID $_ /T /F }

node .\scripts\local-db.mjs stop
```

`/T` 结束子进程树，`/F` 强制结束。该命令会影响所有监听本机 3000 端口的进程，不能在未确认占用者时作为常规启动前置命令。此处 PowerShell 使用管道直接换行，不需要在 `|` 后添加反斜杠。

## 重启

停止网站后重新执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

通常只有以下变更需要重启：依赖安装、环境变量、部分 Next.js 配置。普通页面和样式修改无需重复启动。

## 生产构建预览

```powershell
# 使用已有构建；不存在构建时会先构建
powershell -ExecutionPolicy Bypass -File .\start.ps1 -Production

# 本次明确重新构建，然后运行生产服务
powershell -ExecutionPolicy Bypass -File .\start.ps1 -Rebuild
```

两种模式都使用 3000 端口，运行前要停止开发服务。`-Production` 不保证重建已有构建；修改代码后需要 `-Rebuild`。不要把 `-Development` 与生产参数混用。

Next.js 将本项目开发产物放在 `.next/dev`。执行 `npm.cmd run build` 可以验证生产构建；单独构建不会自动替换正在运行的开发服务。

## 已初始化数据库后的快捷启动

确认数据库已运行且结构、公共资料均已就绪后，可以只启动网页：

```powershell
npm.cmd run dev
```

这个命令不会启动数据库、迁移或导入资料。初次安装仍使用完整流程。

## 使用自己管理的 PostgreSQL

此路径与自带数据库助手二选一：

1. 以 `.env.example` 为字段参考，在 `.env.local` 填入你自己的真实 PostgreSQL 连接。
2. 配置认证、邮件与所需外部服务。
3. 确保数据库角色具有建表及创建 `pg_trgm` 扩展的权限。
4. 执行：

```powershell
npm.cmd run db:migrate
npm.cmd run db:accounts
npm.cmd run db:import
npm.cmd run dev
```

自行管理数据库时无需 `db:start` 或 `start.ps1`。不要把本地测试连接误设为生产库。

## 从手机查看

当前脚本只监听电脑的 `127.0.0.1`。手机上的 `127.0.0.1` 指向手机本身，不能直接访问电脑服务。日常手机使用应访问已部署的 HTTPS 正式站；桌面可用浏览器设备模拟检查窄屏。若要开放局域网调试，需要另外统一监听地址、可信来源与 OAuth 回调配置，当前脚本没有自动配置该模式。

## Windows 路径与权限

- 路径含空格、`&` 或中文时，使用 `Set-Location -LiteralPath "实际路径"`。
- 项目通过临时 ASCII junction 让 Windows PostgreSQL 访问同一份本地集群，不是复制另一份数据库。
- `-ExecutionPolicy Bypass` 只用于本次 PowerShell 启动，不要求永久降低系统执行策略。
- 安装缓存不可写时，可用 `npm.cmd ci --cache .\tmp\npm-cache`。
