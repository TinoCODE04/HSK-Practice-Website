import { readFile, writeFile } from "node:fs/promises";
import { simplifyLearningContent } from "../lib/chinese.ts";
import { loadPracticeContent } from "./practice-data.mjs";
import {
  loadGrammarContent,
  GRAMMAR_CONTENT_VERSION,
} from "./grammar-data.mjs";
const grammarContent = await loadGrammarContent();
const read = async (name) =>
  JSON.parse(
    await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"),
  );
const raw = await read("vocabulary"),
  extra = await read("enrichment"),
  grammar = grammarContent.grammar,
  characters = await read("characters"),
  questions = await loadPracticeContent();
const rows = raw.map((v) =>
  simplifyLearningContent({
    ...v,
    ...extra[v.id],
    id: v.id,
    level: v.level,
  }),
);
const trilingual = (v) =>
  (v.examples ?? []).filter(
    (e) => e.zh?.trim() && e.en?.trim() && e.th?.trim(),
  );
const unique = (v) =>
  new Set(trilingual(v).map((e) => e.zh.replace(/\s/g, ""))).size;
const missing = (v) => [
  ...["zh", "en", "th"]
    .filter((l) => !v[l]?.trim())
    .map((l) => `definition:${l}`),
  ...(unique(v) < 3 ? ["three-distinct-trilingual-examples"] : []),
  ...(!v.collocations?.length ? ["collocations"] : []),
];
const coverage = [1, 2, 3, 4, 5, 6].map((level) => {
  const selected = rows.filter((v) => v.level === level);
  return {
    level,
    words: selected.length,
    zh: selected.filter((v) => v.zh).length,
    en: selected.filter((v) => v.en).length,
    th: selected.filter((v) => v.th).length,
    withThreeExamples: selected.filter((v) => unique(v) >= 3).length,
    structurallyComplete: selected.filter((v) => !missing(v).length).length,
    examples: selected.reduce((n, v) => n + (v.examples?.length ?? 0), 0),
    trilingualExamples: selected.reduce((n, v) => n + trilingual(v).length, 0),
    reviewed: 0,
    grammar: grammar.filter((g) => g.level === level).length,
    grammarPoints:
      grammarContent.stats.find((s) => s.level === level)?.points ?? 0,
    grammarExamples:
      grammarContent.stats.find((s) => s.level === level)?.examples ?? 0,
    read: characters.filter((c) => c.level === level && c.kind === "read")
      .length,
    write: characters.filter((c) => c.level === level && c.kind === "write")
      .length,
    questions: questions.filter((q) => q.level === level).length,
  };
});
const gaps = rows
  .filter((v) => missing(v).length)
  .map((v) => ({
    id: v.id,
    word: v.word,
    level: v.level,
    missing: missing(v),
    review: "pending",
  }));
const report = {
  catalogVersion: "hsk2026-pdf-1",
  builtAt: new Date().toISOString(),
  levels: coverage,
  totalWords: rows.length,
  reviewStatus: "unreviewed; structural completeness is not language approval",
  gaps: gaps.length,
};
await writeFile(
  new URL("../data/coverage.json", import.meta.url),
  JSON.stringify(report, null, 2) + "\n",
);
await writeFile(
  new URL("../data/content-gaps.json", import.meta.url),
  JSON.stringify(gaps, null, 2) + "\n",
);
const lines = [
  "# 内容覆盖与待办",
  "",
  `内部内容版本：${report.catalogVersion}。统计日期：${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date())}。`,
  "",
  "词目范围完整。以下“结构齐全”只表示三语释义、至少3个不同三语例句及搭配有值，**不代表语言审核完成**。开放词典释义、语料例句和机器译文均保留待校对状态。",
  "",
  "| 等级 | 本级词目 | 中文 | 英文 | 泰语 | ≥3三语例句 | 结构齐全 | 语法主题 | 认读字 | 书写字 | 练习 |",
  "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
  ...coverage.map(
    (v) =>
      `| HSK${v.level} | ${v.words} | ${v.zh} | ${v.en} | ${v.th} | ${v.withThreeExamples} | ${v.structurallyComplete} | ${v.grammar} | ${v.read} | ${v.write} | ${v.questions} |`,
  ),
  "",
  "- 四至六级本级合计4400词，共享基础1000词。累计四级2000、五级3600、六级5400。",
  "- 当前统计与网站相同：公共中文正文通过OpenCC转为简体，繁简转换后相同例句合并再统计；原始PDF和提取JSON保留原样。来源、英泰译文及个人笔记不参与转换。",
  "- 汉字认读1940字，书写700字（书写与认读分别计数）。一至二级共用100个书写字，导入等级标记为2。",
  `- 收录例句关联 ${coverage.reduce((n, v) => n + v.examples, 0)} 条，其中中英泰齐全 ${coverage.reduce((n, v) => n + v.trilingualExamples, 0)} 条。相同语料可能关联多个词，不能视为同样数量的独立原创句。`,
  `- 尚有 ${gaps.length} 个词至少缺少一项必要内容。逐词待办见 data/content-gaps.json。`,
  "- 专业语言复核完成数目前为0；30个完整原创词条也标记为辅助学习草稿。",
  `- 89个语法主题分为391个具体教学用法，每项至少3个不同语境的中英泰例句，共${grammarContent.stats.reduce((n, s) => n + s.examples, 0)}句。范围依据大纲正文304–311页，讲解、例句、译文为未专业复核的学习草稿。主题数和用法数不是官方考试题数。详见 grammar-coverage.md。`,
  `- ${questions.length}道全中文分项练习含原有52道编写/官方样题、89道语法判断、120道中文释义选词／词语释义／语境填词／例句理解题，以及108道新增语境、搭配、语法、选句、阅读和排序原创题（各级36题）。新增选择题及中文词义题均有逐项说明，目标词已按累计大纲核对并关联原词条。120道中文词义练习覆盖30个原创词条；题库仍需持续增加，不能视作全词库或整套模拟的完整训练量。`,
  "- 三个等级共6个写作任务；真实图片保留来源。没有完整音频材料，听力模拟与整套模拟考试未启用。",
  "",
  "## 后续内容工作",
  "",
  "1. 逐词补齐缺失释义、搭配及例句；核对多音、多义及词性。",
  "2. 逐句检查语料命中是否为目标词义，简繁体、使用场景和级别难度是否合适。",
  "3. 对机器辅助中文/泰语译文进行中英泰语言复核，修改后再标记通过。",
  "4. 扩充各级阅读、选句和排序练习，取得真实音频后再提供听力练习。",
  "5. 开放语料授权和署名见 enrichment-report.md；大纲和用户PDF未明确再分发许可，原PDF不随代码复制。",
  "",
  "复算：npm run content:audit。词目提取：extraction-report.md；辅助语料及机器翻译来源：enrichment-report.md。",
];
await writeFile(
  new URL("../docs/content-coverage.md", import.meta.url),
  lines.join("\n") + "\n",
);
console.log(JSON.stringify(report, null, 2));
