# HSK 学习室 · HSK Study

面向新版 HSK 四、五、六级的中文学习 Web 应用，提供词汇、语法、成语、汉字、分项练习、写作与学习统计。支持邮箱密码和 Google 登录，个人学习记录随账号保存，适配手机、平板与桌面。

本项目是持续完善中的学习辅助系统。词典解释、原创例句及英泰译文仍需专业语言复核；内容范围与已知缺项见[内容覆盖报告](docs/content-coverage.md)。本站不代表官方考试机构。

## 目录

- [快速开始](#快速开始)
- [启动、停止与重启](#启动停止与重启)
- [主要功能](#主要功能)
- [技术栈与架构](#技术栈与架构)
- [配置与部署文档](#配置与部署文档)
- [目录结构](#目录结构)
- [开发与验证](#开发与验证)
- [内容、数据与许可](#内容数据与许可)

## 快速开始

### 环境要求

| 项目     | 要求                                               |
| -------- | -------------------------------------------------- |
| Node.js  | 推荐 24.x，使用项目锁定的依赖版本                  |
| 包管理器 | npm，提交并使用 `package-lock.json`                |
| 本地运行 | Windows PowerShell；内置 PostgreSQL 无需 Docker    |
| 登录     | 配置 Google OAuth 或 SMTP 邮箱密码登录中的至少一种 |
| 头像上传 | 另外连接 Vercel Private Blob                       |
| Python   | 仅内容提取、离线加工和部分校验需要，运行网站不需要 |

以下命令均在包含 `package.json`、`start.ps1` 的 **`HSK Website` 仓库根目录**执行。Windows 示例统一使用 `npm.cmd`，避免 PowerShell 的 `npm.ps1` 执行策略问题。

### 已配置好的电脑：日常启动

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

浏览器打开 **<http://127.0.0.1:3000>**，保持启动终端运行。默认是开发模式，保存页面代码和样式后浏览器自动更新。

### 首次安装

```powershell
npm.cmd ci
npm.cmd run db:start
npm.cmd run auth:setup-local
```

上述命令创建本地数据库，并补齐本地认证密钥。随后：

1. 在生成的 `.env.local` 中配置[SMTP](docs/smtp.md)或[Google 登录](docs/google-oauth.md)。**保留生成的本地 `DATABASE_URL`。**
2. 如需上传头像，再按[头像存储说明](docs/avatar-storage.md)连接 Private Blob。
3. 执行日常启动命令。`start.ps1` 会补齐公共表与账号表、导入公共学习内容，再启动网站。

不要先把带占位密码的 `.env.example` 覆盖成 `.env.local` 再使用本地数据库助手。自备 PostgreSQL 的配置路径见[本地开发](docs/local-development.md)。

## 启动、停止与重启

### 正常停止

先在网站启动终端按 **`Ctrl+C`**，再按需停止本地数据库：

```powershell
node .\scripts\local-db.mjs stop
```

`Ctrl+C` 停止网站；数据库由独立进程运行，需要上面的命令单独停止。停止不会删除 `.local-db` 中的数据。

### 3000 端口未释放时

先检查占用者，确认是本项目进程，再使用强制停止命令：

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue |
  Select-Object LocalAddress, LocalPort, OwningProcess
```

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue |
  Select-Object -ExpandProperty OwningProcess -Unique |
  ForEach-Object { taskkill /PID $_ /T /F }

node .\scripts\local-db.mjs stop
```

`/T /F` 会强制结束占用该端口的进程树；仅作为正常停止无效时的处理方式。它不用于停止 Vercel 或 Neon 上的服务。

### 重启及生产预览

```powershell
# 重启开发预览
powershell -ExecutionPolicy Bypass -File .\start.ps1

# 使用已有生产构建；没有构建时会先构建
powershell -ExecutionPolicy Bypass -File .\start.ps1 -Production

# 重新构建并运行生产版本
powershell -ExecutionPolicy Bypass -File .\start.ps1 -Rebuild
```

不要同时运行上述多个网站进程。生产预览中的代码修改需要重新构建；环境变量修改后需要重启。完整说明见[本地启停指南](docs/local-development.md)。

## 主要功能

| 模块           | 功能                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------ |
| 账号与个人资料 | 邮箱验证、Google 登录、实时用户名检查、密码强度提示、找回密码、修改用户名/邮箱/密码、绑定与解绑 Google、头像 |
| 学习概览       | 今日时长、7/30 天图表、掌握进度、学习时段与模块分布                                                          |
| 词汇           | 本级/累计范围，中英泰与拼音搜索，首字母和条件筛选，连续浏览、详情、朗读、掌握标记、收藏及笔记                |
| 语法与成语     | 语法大纲分块与用法、三语辅助；130 条通用表达、场景例句与独立学习记录                                         |
| 汉字与考试指南 | 认读/书写字、自由练字画布、考试结构、题型讲解与样题                                                          |
| 分项练习       | 分类与来源筛选、题量/顺序、进度恢复、作答解析、错题回看与重新练习                                            |
| 写作           | 任务与配图、字数、可选计时、草稿、历史版本与自查                                                             |
| 记录与备份     | 按账号隔离的收藏、笔记、错题、统计；JSON 导出、导入预览、合并与确认替换                                      |
| 手机体验       | 紧凑顶部工具栏、底部“概览/词汇/语法/成语/更多”、横屏适配、触控按钮、可滚动阅读面板                           |

学习时长仅统计前台有效学习，后台及长时间无操作暂停。学习状态由用户手动标记，没有自动间隔复习调度。系统未提供整套模拟考试、AI 作文评分、完整离线模式或无音频材料的听力测验。设备语音不可用时朗读按钮不可用。

## 技术栈与架构

下列版本来自当前 `package.json`，不表示第三方服务的最新版本。

| 层次       | 技术                                                             |
| ---------- | ---------------------------------------------------------------- |
| 应用框架   | Next.js 16.5 App Router、React 19.3、TypeScript 7                |
| UI         | Tailwind CSS 4、shadcn/ui、Radix UI、Lucide 图标                 |
| 认证       | Better Auth 1.7.30、Google OAuth、HttpOnly 会话 Cookie           |
| 数据库     | PostgreSQL、`pg` 8.23；本地 Embedded PostgreSQL，线上 Neon       |
| 邮件       | Nodemailer 10.6，通过 SMTP 发送验证与密码重置邮件                |
| 头像       | Vercel Blob 2.9 Private Storage、浏览器 Canvas、Sharp 0.35       |
| 学习辅助   | TanStack Virtual、zxcvbn-ts、OpenCC                              |
| 部署与验证 | GitHub → Vercel、Node Test Runner、Playwright/Chrome、TypeScript |

```mermaid
flowchart LR
  Browser[手机 / 桌面浏览器] --> App[Next.js 应用与 Better Auth]
  App --> DB[(PostgreSQL / Neon)]
  App <--> Google[Google OAuth]
  App --> SMTP[SMTP 发件服务]
  SMTP --> Inbox[注册用户自己的收件箱]
  App --> Blob[Vercel Private Blob 小头像]
```

**职责划分：**GitHub 保存代码；Vercel 运行网站；Neon 保存账号、公共内容和学习记录；SMTP 发送邮件；Google 提供身份授权；Blob 保存图片文件。本版认证运行在 Next.js 的 Better Auth 中，不使用 Neon 托管认证。

## 配置与部署文档

| 文档                                               | 内容                                                      |
| -------------------------------------------------- | --------------------------------------------------------- |
| [文档导航](docs/README.md)                         | 首次安装、日常维护和上线的阅读顺序                        |
| [本地开发与启停](docs/local-development.md)        | 安装、启动、停止、端口释放、生产预览、自备数据库          |
| [环境变量与系统架构](docs/configuration.md)        | 完整变量表、环境文件职责、本地与线上隔离                  |
| [Google 登录与账号流程](docs/google-oauth.md)      | Google Cloud 客户端、回调地址、邮箱注册、验证、绑定与解绑 |
| [SMTP 邮件配置](docs/smtp.md)                      | Gmail 应用专用密码、发件人/收件人、验证及排错             |
| [Neon 与数据库维护](docs/neon-database.md)         | 连接池/直连、建表、首次导入、增量迁移、备份边界           |
| [Vercel 与 GitHub 部署](docs/vercel-deployment.md) | 环境变量、正式域名、发布顺序、验收与回退                  |
| [头像与 Private Blob](docs/avatar-storage.md)      | 连接存储、本地凭据、文件命名、历史保留、清理              |
| [维护、测试与故障排查](docs/maintenance.md)        | 内容更新、测试命令、常见报错与诊断顺序                    |

已有的[账号与部署说明](docs/accounts-and-deployment.md)保留为文档入口；旧链接仍可使用。

## 目录结构

```text
app/              页面、Route Handlers、全局及模块样式
components/       学习功能、账号功能和 UI 组件
hooks/            内容请求、学习计时和交互状态
lib/              认证、数据库、学习记录、备份、头像与内容逻辑
migrations/       公共学习内容的 SQL 迁移
scripts/          本地/云端数据库、账号迁移、导入、审计与验证
data/             公共学习资料及来源描述
public/           网站静态资源与写作配图
tests/            单元测试和可选集成测试
docs/             配置、维护、来源、覆盖报告与设计记录
start.ps1         本地数据库、迁移、内容导入和网站启动入口
```

`node_modules/`、`.next/` 为生成目录；`.local-db/` 为本地数据库集群；`.env.local`、`.env.cloud`、`.env.vercel-blob` 和 `.vercel/` 包含本机配置或凭据，不上传 GitHub。

## 开发与验证

本项目按维护者要求直接在 `main` 操作。提交前检查变更范围及私密文件：

```powershell
git status --short
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

应用启动后可运行浏览器回归；使用范围和真实外部服务调用见[测试说明](docs/maintenance.md#测试与验证)。本地修改不会自动上传 GitHub；Git 推送及 Vercel 发布是后续独立步骤。

## 内容、数据与许可

资料范围以项目中记录的考试大纲与来源文件为准，网页展示数量不等同于考试题量。导入数据使用稳定 ID；修改页面代码不需要重新提取 PDF，修改公共资料 JSON 后则需要执行对应导入。

- [资料与版本](docs/sources-and-version.md)
- [整体内容覆盖](docs/content-coverage.md)
- [语法覆盖](docs/grammar-coverage.md)
- [成语来源与覆盖](docs/idioms-content-coverage.md)
- [分项练习覆盖](docs/practice-coverage.md)
- [开放语料与翻译来源](docs/enrichment-report.md)

个人记录保存在当前连接数据库的账号中。本地与线上账号不自动同步；旧匿名浏览器记录不自动迁移。JSON 导出用于个人学习记录备份，不等于 Neon 整库或 Blob 图片备份。

项目使用的开放词典、语料、原样题及配图应分别遵守其来源与授权说明，不将所有内容视为同一许可。正式考试安排请以官方通知为准。
