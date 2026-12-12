# HSK 学习室

HSK3.0 四、五、六级学习网站，无间隔复习。通过邮箱密码或 Google 登录，公共内容与按账号隔离的个人学习记录保存在 PostgreSQL。请先阅读 [账号功能与部署说明](docs/accounts-and-deployment.md)，补齐认证表与环境变量。

**当前是可运行的第一版，内容仍在分批完善。** 已有完整5400个词目；没有把机器译文或开放语料当作全部审核完成的教材。详细数量与缺项见 [内容覆盖报告](docs/content-coverage.md)。

## 本机启动

在 **HSK Website** 目录打开终端。需要 Node.js 24 LTS，依赖已经安装在当前项目中。

```powershell
# 新复制项目时，先安装锁定依赖；当前工作区已安装，可跳过
npm ci

# 启动本地 PostgreSQL 和网站，默认开启代码与样式自动更新
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

打开 **http://127.0.0.1:3000**，保持启动终端运行。默认使用开发模式：修改并保存 `app/`、`components/`、`hooks/` 等页面代码或 `app/globals.css` 后，已打开的网站会自动更新，无需每次重新构建、停止或启动。`-Development` 参数仍兼容。首次打开某个页面可能需要等待编译。

开发模式固定使用3000端口。如果端口已占用，应先在原启动终端按 Ctrl+C 停止网站，再启动；登录域名及端口需要与认证和 Google 回调配置一致。

需要运行生产版本时，明确使用 `-Production`；代码修改后的生产构建使用 `-Rebuild`（同时表示生产模式）：

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1 -Production
powershell -ExecutionPolicy Bypass -File .\start.ps1 -Rebuild
```

自动更新针对页面代码与样式；公共词汇、语法、例句JSON仍按内容导入流程更新。安装或修改依赖、部分配置时可能需要重新启动。普通学习标记、收藏和笔记保存到当前账号。

本地数据库监听 `127.0.0.1:54329`，数据库名 `hsk_study`。辅助脚本自动生成随机密码并保存到 `.env.local`，集群保存在 `.local-db`，不依赖 Docker 或系统服务。Windows 中文路径通过临时 ASCII junction 访问同一份集群。**使用该辅助脚本时不要预先将示例占位密码复制成 `.env.local`。**

停止网页服务可在启动终端按 Ctrl+C。需要停止本地数据库时运行：

```powershell
npm run db:stop
```

## 使用自己的 PostgreSQL

部署到Netlify时，请按[线上PostgreSQL连接说明](docs/netlify-postgres.md)配置。已提供 `.env.cloud.example` 和 `setup-cloud-db.ps1`，把云端数据库建表／导入与本机启动分开，避免覆盖本机连接信息。

复制 `.env.example` 为 `.env.local`，填写实际数据库连接。服务端通过 `pg.Pool` 连接，浏览器不接触连接凭据。数据库需允许建立 `pg_trgm` 扩展。

```powershell
npm run db:migrate
npm run db:import
npm run build
npm start
```

自己管理数据库时无需运行 `start.ps1` 或 `db:start`。迁移有校验和记录；导入以稳定ID参数化 upsert，可重复执行。没有修改公共内容的网页接口。

项目路径中的 `&` 会影响部分 Windows `.cmd` 包装器，脚本已直接使用 Node 执行本地工具。若受限终端不允许默认 npm 缓存，可给安装命令加 `--cache=../tmp/npm-cache`。

## 目录

```text
app/                  页面、只读 Route Handler、全局样式
components/           学习功能与官方 shadcn/ui 组件
hooks/                内容请求
lib/                  类型、pg 查询、账号认证、云端进度与备份逻辑；保留旧 IndexedDB 工具但账号模式不调用
migrations/           可复现的 PostgreSQL 迁移
scripts/              本地数据库、提取、导入、内容校验和验证脚本
data/                 词目、辅助释义、语法、汉字、考试与题库导入数据
data/external/        本地保留的开放语料快照、翻译缓存及构建工具
public/images/        官方样题中提取的实际写作配图
docs/                 需求、来源、覆盖报告和验证说明
tests/                进度、存储、内容及真实数据库验证
.env.local            本机私密连接信息，不提交
.local-db/            本地 PostgreSQL 集群，不提交
```

`.next` 与 `node_modules` 是构建与依赖目录，不是原始代码。原PDF保留在原位置，未修改或复制为网页资源。

## 学习功能

- 学习概览改为紧凑仪表盘，提供今日学习时长、7／30天图表、词汇掌握环、学习时段和模块分布。只统计前台有效学习，后台或2分钟无操作暂停，记录随账号保存，支持备份；旧记录不补造历史时长。使用与迁移见[学习概览与计时说明](docs/learning-overview.md)。
- “语法”下方新增[成语模块](http://127.0.0.1:3000/idioms)，统一学习130条常用表达（126条成语、2条惯用语、2条谚语），不分HSK等级。每条有拼音、中文解释、用法、搭配、使用提醒和3个原创场景例句，共390例。支持搜索、主题／学习状态筛选、朗读、左右键切换、收藏和笔记；已接入全站搜索、笔记与收藏及JSON备份。维护见[成语内容与来源报告](docs/idioms-content-coverage.md)。
- 四至六级本级／累计词汇，中文、拼音、英文、泰语搜索，词性、主题、掌握状态、收藏和笔记筛选。
- 词汇搜索框缩短为桌面220px，搜索框与筛选按钮之间提供“全部、A–Z”拼音首字母索引；忽略声调，能与搜索及其他条件组合。“全部”清除首字母限制。手机字母条可横向滑动，支持方向键／Home／End移动焦点；已删除“随机一个”功能。
- 词汇使用全宽紧凑网格，宽屏每行8词，较窄屏幕自动调整列数。展示15px蓝色序号、词汇与拼音，收藏星标统一位于每框最右侧；词汇桌面18px、手机16px。词汇标题不显示“本²”这类右上角编号，不同读音／义项仍保留独立词条。普通格子最小高度桌面72px／手机68px，长词或拼音换行时按实际内容撑高，减少底部留白。序号按当前搜索／筛选结果顺序从1开始；连续滚动、不再分页。解释与例句在点开后的居中宽阅读面板中显示，固定上一词／下一词和关闭按钮，关闭后回到对应词汇。大词库仅渲染当前附近的词汇，详情例句按需读取。
- 学习状态仅有学习中、已掌握，默认学习中；列表不逐项显示状态徽章，详情提供两种状态的手动切换。收藏和笔记互不替代，答错不自动覆盖掌握标记。“易混词汇”标记、筛选、分类及统计已移除；旧备份仍可导入并保留其他学习记录。
- 保留上次词汇浏览位置。旧备份及本地记录中的未学、熟悉兼容为学习中；已掌握、收藏、笔记、错题和作文继续保留。
- 四至六级89个语法主题、认读／书写汉字、自由练字画布、考试指南。
- 考试指南提供结构总览、听力、阅读、写作、口语五个分类。紧凑结构表可直接进入对应题型，四／五／六级分别有7／7／8个笔试部分的讲解，包含样题、可展开的答案解析、作答步骤和常见失误。阅读可进入对应练习，写作可打开原任务及真实配图；总时长与分项作答时间分开说明。听力仅提供文字稿学习，没有配套录音的部分不启用听力测验。
- 369道全中文分项题，四／五／六级分别130／150／89题。包括各级36道原创语境选词、搭配、语法、选句、阅读和排序题，官方样题、改编题和语法判断；30词对应120道中文释义选词、词语选释义、语境填词与例句理解，均有逐项解析。题干、选项及解析统一中文。词汇／语法／阅读分类支持未做、待巩固错题、收藏与来源筛选，可设置题量和顺序。
- 分项练习支持键盘A—D或数字键选择、左右键换题、Enter提交（编辑笔记时不启用）；题号导航、排序撤销、暂停计时、题目收藏与笔记。练习组、未提交选择、提交状态和位置保存在账号中，刷新后可继续。结果页支持逐题回看和只练本组错题；提交与计分原子保存，失败可重试，重做保留原错题历史。
- 按等级的写作题、真实配图、字数、自选计时、草稿自动保存、历史版本和自查。
- 保留错题历史及后来答对情况，支持“已理解”、重新练习和备注。
- 基于实际范围与记录的统计；可选的每日手动目标。
- JSON导出、格式验证、导入预览、合并／确认替换和确认重置。

词汇和语法的英文、泰语学习辅助可按需开关；分项练习全部使用中文题。中文朗读使用设备已安装的中文语音；不可用时禁用播放按钮，不自动播放。自由练字不评判笔顺。没有AI作文评分，也没有使用文字稿冒充听力录音。

个人数据与账号和所连接的数据库关联；不同设备访问同一线上站点并登录同一账号即可恢复记录。认证 Cookie 仍与访问域名关联；本地数据库与 Neon 账号分别保存。当前不提供离线内容缓存或断网编辑队列，失败时应保留页面并重试。

## 资料和内容维护

语法首页按大纲“语法内容”栏逐行分块，直接显示原文，四／五／六级分别94／70／50块。例如“彼此、如此、本”是一个块，名量词列表和“眼”分别成块，固定格式与复句也按行分别显示。打开块后，其成员的讲解和例句同时依次展开，可点击块内索引定位。仍覆盖180／130／81种教学用法和1174条三语例句，每项至少3句。数量为本站展示划分，不是考试题量。原89个记录ID保留在各原主题的首块，其余块使用稳定扩展ID；新块可独立收藏、记录掌握状态及笔记。英文、泰语可按需显示。

详见 [语法覆盖报告](docs/grammar-coverage.md)。新增用法保存在 `data/grammar-points-4.json`、`data/grammar-points-5.json`、`data/grammar-points-6.json`。`npm run db:import` 会一并导入；只更新语法可用 `npm run content:grammar`，导入前自动备份原公共语法行，重复执行不会新增重复记录。`npm run content:grammar-audit` 重新校验覆盖及例句。例句和译文是本站编写的辅助学习草稿，尚未经专业语言复核。

词目、认读字、书写字和语法范围以提供的大纲为准，三个英文PDF辅助核对四至六级。笔试依据44页结构与样题；口语单独核对官方HSK3.0样题包中对应级别试卷。每条内容保留来源页码或语料编号。

考试指南的基础结构、写作任务在 `data/exams.json`，逐题型的样题与讲解在 `data/exam-guides.json`。只更新考试指南可运行 `npm run content:exams`：导入前校验资料版本，备份原公共考试行和相关改编题，再以事务更新；不会修改个人记录。完整 `npm run db:import` 也包含同一套指南。修改公共内容JSON后需要导入，页面代码与样式仍自动更新。来源页码、各级覆盖和维护方法见 [考试指南覆盖报告](docs/exam-guide-coverage.md)。

分项题库由 `data/questions.json` 和 `data/practice-authored.json` 合并，新增原创题的可复现编写记录在 `scripts/build-authored-practice.mjs`。`npm run content:practice` 校验后备份原公共题库，再事务导入，保持题目ID；完整导入也使用同一合并逻辑。首屏仅读取轻量题目目录，开始练习后再获取本组题干、选项和解析。个人练习组随JSON备份一起导出／合并；旧备份没有练习组字段也可导入。详见 [分项练习覆盖与功能](docs/practice-coverage.md)。

- [词目提取报告](docs/extraction-report.md)：5400词、1940认读字、700书写字、兼容字符与已发现源文件问题。
- [覆盖与待办](docs/content-coverage.md)：各级实际数量、必要字段缺项及后续工作。
- [开放语料与翻译来源](docs/enrichment-report.md)：CC-CEDICT、Wiktionary、Tatoeba、机器翻译路线和授权署名。
- [版本说明](docs/sources-and-version.md)：内部版本与官方资料口径。

词条的读音、同形词和义项以稳定的源编号区分，不按汉字去重。`data/content-gaps.json` 是内容维护队列；三语有值不等于语言审核通过。

公共中文释义、搭配、例句、语法和练习正文在导入时使用 OpenCC 转为简体；混合简繁输入和重复转换有回归验证，合法的“著作、著名、显著”等保留。原始PDF、提取JSON、词条ID、拼音、英泰译文、来源、个人笔记和作文保持原样。相同中文例句在转换后合并，覆盖报告使用网站实际呈现的数量。

已有数据库可执行 `npm run content:simplify`：事务更新前备份受影响的公共记录到工作区 `tmp/chinese-content-*.json`，重复执行不产生内容变化。常规 `npm run db:import` 也自动执行同样的中文整理，不需要单独操作或安装pgAdmin。

Python 3.11+ 用于资料提取与批量内容维护，不参与网页运行：

```powershell
python -m pip install -r scripts/requirements.txt
python scripts/extract_sources.py
python scripts/build_curriculum.py
python scripts/enrich_content.py
node scripts/build-practice.mjs
python scripts/import_content.py
npm run content:audit
```

提取脚本内保留用户PDF的原路径，可调整路径或 `--cache-root`。已有导入JSON足够运行网站，不必重新提取。`enrich_content.py` 默认从本地开放语料快照离线重建；`--download` 刷新语料；可选 `--machine` 使用本地 Argos 模型生成待校对翻译。模型、额外 Python wheels 和详细配置见 enrichment-report.md，运行网站无需它们、API key 或AI服务。

## 验证

```powershell
npm run typecheck
npm test
npm run test:catalog
python -m unittest discover -s tests -p "test_*.py"
npm run build

# 网站启动后，使用独立临时浏览器会话，不改正常浏览器的数据
npm run test:browser
```

账号浏览器检查使用本机 Chrome、`127.0.0.1:3000` 和本地测试账号。`HSK_QA_DIR` 可指定截图及检查结果目录，默认输出系统临时目录 `hsk-account-qa`。旧语法和练习浏览器脚本面向匿名 IndexedDB 模式，不再作为本版验收入口。账号验证方式见 [账号功能与部署说明](docs/accounts-and-deployment.md)。

后续主要工作是补齐缺少的词义、搭配和不同语境例句，完成中英泰语言复核，以及扩充题库和有真实音频的听力材料。当前不开放整套模拟考试。
## 账号登录更新

网站现已接入账号保存模式。请先阅读 [账号功能与部署说明](docs/accounts-and-deployment.md)，补齐认证表与邮件环境变量。旧匿名浏览器记录不自动导入账号。Google 登录与邮箱验证都需要正确配置外部服务。
