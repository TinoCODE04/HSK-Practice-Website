# 成语模块：内容、来源和维护

版本：`common-idioms-2026-12-06-trilingual`。入口为 `/idioms`，侧栏位于“语法”之后。统一展示，不设置四、五、六级筛选，不改变其他页面保存的目标HSK等级。

## 实际内容

已完成130条常用表达、390个原创使用例句：126条成语、2条惯用语（不见不散、话里有话）、2条谚语（万事开头难、失败是成功之母）。每条都有规范拼音、简体中文解释、使用方式、至少2个搭配、使用提醒、3个不同语境的例句和逐句说明。无缺项、占位句或用相同句子更换人名凑数。例句为本站原创教学场景，不能称为新闻、文学原文或考试原句。内部内容复核已完成，不声称通过独立专业语言认证。

| 主题       | 条数 |
| ---------- | ---: |
| 学习与做事 |   40 |
| 判断与变化 |   26 |
| 情绪与态度 |   25 |
| 沟通与合作 |   22 |
| 生活与场景 |   17 |

拼音采用词典本调，例如“一”标yī、“不”标bù；口语连读可能发生变调。多音字已检查，包括一模一样的mú、丢三落四的là、称心如意的chèn、供不应求的gōng／yìng。拔苗助长可用别名“揠苗助长”检索。

## 选材依据与边界

各词目的来源关系与定位保存在数据库 `body.sources` 和[来源清单](../data/idiom-sources.json)，页面按既有要求不为每条例句重复显示来源脚注。

- 用户PDF `D:/Downloads/idioms-and-proverbs-intermediate-chinese-vocabulary-list.pdf` 已完整读取2页，25个词目中选取15个表达；另10个“成语、名句、比喻、出处、含义”等普通词汇不冒充成语导入。原文件标注Chinese Boost与CC BY-SA 4.0，未复制其释义或例句。原文件SHA-256：`f5d775d52bc799703d865296561deaac6b720da56a63b6f3a6cc7ca3752e30a3`，文件未改动。
- 已有用户提供的新版官方大纲5400词库可精确匹配15条，保留对应词条ID及大纲词目定位；其余常用表达作为学习补充，不编造新版等级。
- [汉考国际官网旧版HSK六级样卷](https://www.chinesetest.cn/userfiles/file/HSK6.pdf)：PDF第11页阅读第65题的选项包含众所周知、实事求是、众说纷纭、大相径庭、五花八门、自相矛盾、七嘴八舌、不相上下；第12页第68题C选项含根深蒂固，共9条。出现记录包含干扰项，只证明公开样卷中出现，不代表正确答案、历年高频或HSK3.0等级。没有用旧版试卷替换当前考试指南。
- [HSKStory词目参考](https://hskstory.com/guides/hsk-30-chengyu-list)：页面显示更新日期2026-10-10，仅用于核对名称；不复制其整篇词表释义、例句或把第三方等级当官方证据。
- [Studocu常考成语资料公开预览](https://www.studocu.vn/vn/document/quang-tri-town-high-school/english-gramar/thanh-ngu-hsk-hay-thi/108683595)和[Studocu 100成语公开预览](https://www.studocu.vn/vn/document/truong-dai-hoc-thuong-mai/tieng-trung-thuong-mai/100-%E6%88%90%E8%AF%AD-100-cau-thanh-ngu-tieng-trung-hsk5/121117022)：仅参考公开可见词目，未获得完整受限文档，不把标题“常考”作为真题证据。

以上网页核对日期为2026-12-06。词目可能同时匹配多个来源，15／9／15等数值不可相加为词库总量。

## 数据与维护

英文和泰语学习辅助保存在 `data/idiom-translations-a.json`、`idiom-translations-b.json`、`idiom-translations-c.json`，覆盖130条释义及390个例句。译文按原中文句子逐一关联，导入前拒绝缺失语言或原文不匹配的条目。页面和详情提供与其他模块共用的English／ไทย开关，分别控制释义和全部例句译文，中文始终保留；选择随个人设置保存。中文“怎么用”、搭配、使用提醒和例句用法说明继续保留中文。英泰释义也进入检索索引。

公共内容位于 `data/idioms-a.json`、`idioms-b.json`、`idioms-c.json`、`idioms-extra.json`，不是硬编码在页面里。`scripts/idiom-data.mjs` 校验完整性、转为简体、关联资料，按规范词形哈希生成稳定ID，再按无调拼音排序。不要通过改排序或序号重建ID；修订词形前应先处理已有记录的对应关系。

```powershell
node --env-file=.env.local scripts/migrate.mjs
node --env-file=.env.local scripts/import-idioms.mjs
node scripts/audit-idioms.mjs
node --env-file=.env.local --import tsx --test tests/idioms.test.ts tests/idioms.integration.test.ts
node scripts/idioms-browser-check.mjs
```

导入在事务中使用参数化upsert，并在更新前备份公共数据。`start.ps1` 仍默认开发模式，完整导入脚本已经包含成语，因此重新启动也会装载此模块。只修改页面／样式仍自动更新。修改内容JSON后需运行导入，再刷新页面；已经打开的详情缓存不会主动轮询数据库。

PostgreSQL新增 `002_idioms.sql` 迁移，独立表和拼音／中文／释义检索索引，无公开写接口。列表仅返回摘要，例句详情按需读取并缓存最多24条，预读相邻项。当前账号版的个人状态、收藏、笔记保存到 PostgreSQL 的账号学习文档，并支持 JSON 导出导入，不写入公共词库。成语在收藏中标为“通用”，不受HSK范围排除，不计入各级词汇掌握数量。

关闭、Escape或切换详情前保存笔记，失败则停留并保留输入；客户端返回导致编辑器卸载时保留当前标签页内的未保存草稿，再次打开可恢复。真正存在未保存内容时，刷新或关页触发浏览器离开提示；只有账号记录服务确认成功才显示已保存，内存草稿不能代替正式保存或备份。

机器统计见[idioms-coverage.json](../data/idioms-coverage.json)。导入前快照、桌面／手机截图和浏览器检查报告位于工作区 `tmp/idioms-module-qa`。上面的 `idioms-browser-check.mjs` 是早期匿名版验证工具；当前账号模式的验证入口见[维护指南](maintenance.md#测试与验证)。
