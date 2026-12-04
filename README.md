# HSK 学习室

HSK3.0 四、五、六级学习网站。无需登录，无间隔复习。公共内容存入 PostgreSQL，个人状态、收藏、笔记、错题、记忆卡学习组和作文保存在当前浏览器的 IndexedDB。

**当前是可运行的第一版，内容仍在分批完善。** 已有完整5400个词目；没有把机器译文或开放语料当作全部审核完成的教材。详细数量与缺项见 [内容覆盖报告](docs/content-coverage.md)。

## 本机启动

在 **HSK Webite** 目录打开终端。需要 Node.js 24 LTS，依赖已经安装在当前项目中。

```powershell
# 新复制项目时，先安装锁定依赖；当前工作区已安装，可跳过
npm ci

# 启动本地真实 PostgreSQL、迁移、导入并启动网站
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

打开 **http://127.0.0.1:3000**，保持启动终端运行。第一次启动会构建生产版本。修改代码后用 `-Rebuild` 重新构建；开发时用 `-Development`。

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1 -Development
powershell -ExecutionPolicy Bypass -File .\start.ps1 -Rebuild
```

本地数据库监听 `127.0.0.1:54329`，数据库名 `hsk_study`。辅助脚本自动生成随机密码并保存到 `.env.local`，集群保存在 `.local-db`，不依赖 Docker 或系统服务。Windows 中文路径通过临时 ASCII junction 访问同一份集群。**使用该辅助脚本时不要预先将示例占位密码复制成 `.env.local`。**

停止网页服务可在启动终端按 Ctrl+C。需要停止本地数据库时运行：

```powershell
npm run db:stop
```

## 使用自己的 PostgreSQL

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
lib/                  类型、pg 查询、IndexedDB、进度与备份逻辑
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

- 四至六级本级／累计词汇，中文、拼音、英文、泰语搜索，词性、主题、掌握状态、收藏和笔记筛选。
- 四种独立掌握状态；收藏、易混标记和笔记互不替代。浏览词条和答错不会自动修改掌握标记。
- 手动选择范围、数量、顺序和正面的记忆卡，翻卡核对，可继续上次学习组。
- 四至六级89个语法主题、认读／书写汉字、自由练字画布、考试指南。
- 261道分项题，含官方样题、官方材料改编、30词的中英泰双向词义练习和完整语法目录的判断练习；五级有真实段落排序交互。
- 按等级的写作题、真实配图、字数、自选计时、草稿自动保存、历史版本和自查。
- 保留错题历史及后来答对情况，支持“已理解”、重新练习和备注。
- 基于实际范围与记录的统计；可选的每日手动目标。
- JSON导出、格式验证、导入预览、合并／确认替换和确认重置。

中英文和泰语可按需开关。中文朗读使用设备已安装的中文语音；不可用时禁用播放按钮，不自动播放。自由练字不评判笔顺。没有AI作文评分，也没有使用文字稿冒充听力录音。

个人数据与访问地址绑定。`localhost`、`127.0.0.1`、不同端口、设备或浏览器各有自己的记录；建议一直使用同一地址，并定期导出。公开内容从数据库读取，当前不提供离线内容缓存和自动跨设备同步。

## 资料和内容维护

词目、认读字、书写字和语法范围以提供的大纲为准，三个英文PDF辅助核对四至六级。笔试依据44页结构与样题；口语单独核对官方HSK3.0样题包中对应级别试卷。每条内容保留来源页码或语料编号。

- [词目提取报告](docs/extraction-report.md)：5400词、1940认读字、700书写字、兼容字符与已发现源文件问题。
- [覆盖与待办](docs/content-coverage.md)：各级实际数量、必要字段缺项及后续工作。
- [开放语料与翻译来源](docs/enrichment-report.md)：CC-CEDICT、Wiktionary、Tatoeba、机器翻译路线和授权署名。
- [版本说明](docs/sources-and-version.md)：内部版本与官方资料口径。

词条的读音、同形词和义项以稳定的源编号区分，不按汉字去重。`data/content-gaps.json` 是内容维护队列；三语有值不等于语言审核通过。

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

浏览器脚本默认Windows已安装的Chrome。其他环境可设置 `HSK_BROWSER_CHANNEL`，或安装 Playwright 的 Chromium。`HSK_TEST_URL` 可指定另一个本地地址，`HSK_QA_DIR` 可指定截图及检查结果目录；默认输出系统临时目录。具体实测结果见 [验证说明](docs/verification.md)。

后续主要工作是补齐缺少的词义、搭配和不同语境例句，完成中英泰语言复核，以及扩充题库和有真实音频的听力材料。当前不开放整套模拟考试。
