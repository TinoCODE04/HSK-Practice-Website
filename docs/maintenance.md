# 维护、测试与故障排查

[文档导航](README.md) · [本地开发](local-development.md) · [环境变量](configuration.md)

## 变更类型与操作

| 改动               | 操作                                       |
| ------------------ | ------------------------------------------ |
| 页面、组件、样式   | 开发模式自动更新；验证后发布代码           |
| 依赖或部分框架配置 | 更新锁文件并重启，运行类型检查/测试/构建   |
| 本地环境变量       | 重启本地网站                               |
| Vercel 环境变量    | 创建新部署并验收                           |
| 公共资料 JSON      | 执行对应导入；只有改页面不会更新数据库内容 |
| 账号/计时/头像结构 | 对正确数据库运行 `migrate-accounts.ts`     |

日常页面修改不需要重新提取 PDF，不需要重建 Neon，不需要重新申请 Google 客户端或 SMTP 密码。

## 内容维护

现有 `data/` JSON 足够运行网站；Python 和开放语料快照只在重新提取或加工内容时需要。原始 PDF 不作为网页下载资源复制进项目。

### 常用命令

下面的内容导入与简体整理命令读取 `.env.local` 中的数据库连接；三个 `audit` 审计命令读取本地资料文件，不连接数据库：

```powershell
npm.cmd run content:grammar
npm.cmd run content:exams
npm.cmd run content:practice
npm.cmd run content:idioms
npm.cmd run content:simplify

npm.cmd run content:audit
npm.cmd run content:grammar-audit
npm.cmd run content:idioms-audit
```

完整本地导入使用 `npm.cmd run db:import`。公共内容导入采用稳定 ID upsert；专用语法/考试/练习更新脚本还包含相应校验和备份步骤，具体以各脚本及覆盖报告为准。它们会更新目标库公共内容，不应在未确认环境时运行。

云端资料更新需显式指定环境，例如只更新公共语法：

```powershell
node --env-file=.env.cloud scripts/import-grammar-points.mjs
```

该专用脚本读取 `DATABASE_URL`；只有完整云端初始化助手会优先使用 `DATABASE_DIRECT_URL`。更新生产资料前确认目标、备份及稳定 ID，不手工随意改用户记录引用的内容 ID。

### 数据与来源

| 数据                 | 维护入口                                                                       |
| -------------------- | ------------------------------------------------------------------------------ |
| 词目、汉字与基础语法 | `data/vocabulary.json`、`data/characters.json`、`data/grammar.json`            |
| 语法细分用法         | `data/grammar-points-4.json`、`grammar-points-5.json`、`grammar-points-6.json` |
| 考试与写作任务       | `data/exams.json`、`data/exam-guides.json`、`public/images/`                   |
| 分项题库             | `data/questions.json`、`data/practice-authored.json`                           |
| 成语及来源           | `data/idioms-*.json`、`data/idiom-sources.json` 和相应翻译文件                 |
| 资料版本与缺项       | `data/sources.json`、`data/content-gaps.json`、各覆盖报告                      |

基础词目范围包含大纲 5400 个源 ID；四至六级页面按本级或累计范围读取。语法页面的“分块”“教学用法”“历史主题”是不同计数口径，不使用旧的主题数替代当前分块数；详见[语法覆盖](grammar-coverage.md)。成语模块收录 130 条通用表达。练习数量与细项以[练习覆盖](practice-coverage.md)和导入结果为准。

公共中文正文导入时使用 OpenCC 统一简体，词条 ID、拼音、英泰内容与个人笔记/作文保持各自原值。三语字段非空不代表人工语言审核通过。

需要重新处理源资料时，先阅读[提取报告](extraction-report.md)、[开放语料与翻译来源](enrichment-report.md)和[版本说明](sources-and-version.md)，再使用对应脚本：

```powershell
python -m pip install -r scripts/requirements.txt
python scripts/extract_sources.py
python scripts/build_curriculum.py
python scripts/enrich_content.py
```

提取脚本可能包含维护者原始 PDF 路径、缓存目录和离线语料依赖，首次使用先核对路径与参数，不把这组命令当作普通网站启动流程。网站运行不依赖 AI API Key，也没有启用 AI 作文评分。

## 测试与验证

### 基础检查

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

`npm test` 使用 Node Test Runner，部分真实数据库集成测试受环境开关控制，默认跳过。看到 skipped 不能解释为真实 SMTP 或 Google 已测试成功。

### 需要本地数据库的验证

先完成本地建表和导入，再启动网站：

```powershell
npm.cmd run test:catalog
npm.cmd run test:study-time-db
```

### 浏览器与账号回归

网站应运行在 `http://127.0.0.1:3000`，本机安装 Chrome，配置指向本地数据库：

| 命令                              | 范围                                                     |
| --------------------------------- | -------------------------------------------------------- |
| `npm.cmd run test:browser`        | 邮箱注册/验证/登录、账号隔离、个人记录保存等             |
| `npm.cmd run test:username`       | 实时重名提示、格式校验、过期请求取消、提交竞争及手机布局 |
| `npm.cmd run test:overview`       | 学习时长、图表、统计、失败恢复、备份与重置               |
| `npm.cmd run test:google-unlink`  | 本地模拟 Google 绑定的解绑保护，不是真实 Google 授权     |
| `npm.cmd run test:profile`        | 个人资料、改邮箱/密码、头像与桌面/手机交互               |
| `npm.cmd run test:avatar-history` | 实际 Private Blob 上传、历史保留、账号隔离和并发清理     |

账号测试使用临时用户和测试邮件收集器，不向真实用户发验证邮件。头像/资料测试会访问**真实已配置 Blob store**并清理自己的测试对象，需要有效凭据；因此不应在生产数据库中执行这些回归。

截图与报告通常在系统临时目录；部分测试支持自己的输出目录设置，见脚本。早期针对匿名 IndexedDB 的 `grammar-browser-*`、`practice-browser-*` 等脚本保留作历史工具，不等同于当前账号模式验收入口。

真实 Google 授权、SMTP 收件、手机 Safari 的键盘与浏览器界面需要另外人工验收。Chrome 触控模拟只能证明所测引擎中的布局和操作行为。

## 常见问题

| 现象                         | 处理                                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm.ps1 cannot be loaded`   | PowerShell 使用 `npm.cmd`，或按本地启动指南使用指定脚本                                                  |
| 3000 端口被占用              | 先 Ctrl+C；检查占用者，必要时按[端口释放说明](local-development.md#强制释放-3000-端口)强制结束本项目进程 |
| 连接 `54329` 失败            | 启动本地数据库，确认 `.env.local` 与助手生成的集群连接匹配                                               |
| 页面一直显示未配置认证       | 检查数据库、认证密钥长度和配置文件；重启应用                                                             |
| Email sign-in unavailable    | 五项 SMTP 字段需全部存在；变量名使用 `SMTP_USER`、`MAIL_FROM`                                            |
| Google sign-in unavailable   | 检查 Google ID/Secret 及运行环境，随后重启/重新部署                                                      |
| `redirect_uri_mismatch`      | 核对实际回调、协议、域名、端口和正在使用的 Google 客户端                                                 |
| 验证邮件超时或收不到         | 按 [SMTP 排错](smtp.md#常见故障)处理；成功注册不保证后台投递成功                                         |
| 本地注册的账号在线上不能登录 | 确认本地 PostgreSQL 与 Neon 的隔离，不要把两个库当成一个账号库                                           |
| 改邮箱后仍显示旧地址         | 先确认旧邮箱，再在新邮箱验证；确认两个步骤都完成                                                         |
| 头像上传 403                 | 检查 Private store、项目连接、OIDC/凭据有效性及当前环境                                                  |
| 只有文件夹，没有图片信息     | 进入具体用户目录查看 `.jpg` 行，文件夹不显示文件元数据                                                   |
| 保存失败或数据冲突           | 保留页面和输入；使用页面重试/复制合并，不先退出或清空缓存                                                |
| 手机看不到更新               | 确认正式站已部署包含该修改的 commit，并刷新；本机文件修改不会自动改变线上                                |

## 备份与日志

个人记录通过网站导出 JSON；数据库通过 Neon 对应备份机制；图片由 Blob 单独管理。三种备份用途不同。

提交问题时说明访问环境、页面路径、发生时间、错误类型和复现步骤。可以提供已脱敏的日志与截图；不要提供数据库连接串、密码、OAuth secret、Cookie 或包含 token 的完整验证链接。

依赖问题先运行 `npm.cmd audit` 查看影响，结合锁文件与实际使用路径处理，不把 `npm audit fix --force` 作为固定安装步骤，以免引入不兼容升级。
