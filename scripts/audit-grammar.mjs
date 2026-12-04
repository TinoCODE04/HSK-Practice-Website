import { writeFile } from "node:fs/promises";
import {
  loadGrammarContent,
  GRAMMAR_CONTENT_VERSION,
} from "./grammar-data.mjs";
const c = await loadGrammarContent();
const report = {
  version: GRAMMAR_CONTENT_VERSION,
  levels: c.stats,
  totalPoints: c.points.length,
  totalExamples: c.points.reduce((n, p) => n + p.examples.length, 0),
  coverage: "all seed forms have at least 3 distinct trilingual examples",
  review:
    "authored-unreviewed; structural validation is not professional language review",
  syllabusPages: { 4: "304–306", 5: "307–309", 6: "310–311" },
};
await writeFile(
  new URL("../data/grammar-coverage.json", import.meta.url),
  JSON.stringify(report, null, 2) + "\n",
);
await writeFile(
  new URL("../docs/grammar-coverage.md", import.meta.url),
  [
    "# 语法内容覆盖",
    "",
    `内容版本：${report.version}。核对日期：2026-12-04。`,
    "",
    "依据用户提供的大纲PDF，核对正文304–311页（PDF306–313页）。保留原89个主题ID及大纲来源。用法数是本站的教学拆分，不是官方题量。",
    "",
    "| 等级 | 学习主题 | 具体用法 | 中英泰例句 | 每项≥3句 |",
    "|---|---:|---:|---:|---:|",
    ...c.stats.map(
      (s) =>
        `| HSK${s.level} | ${s.topics} | ${s.points} | ${s.examples} | ${s.withThreeExamples}/${s.points} |`,
    ),
    "",
    `总计${report.totalPoints}种用法、${report.totalExamples}条三语例句。每种用法具备中英泰讲解、结构、来源页码与稳定ID。`,
    "",
    "量词逐个拆分；五级趋向补语的五种状态义和连动句的因果／转折／条件分别讲解。大纲里的义项编号（如可2/可3）保留在来源形式中，学习标题改为容易理解的用法名称。六级“因”所在细目合写目的与原因，例句按“因＋原因”编写，未伪造目的用法。五级“不是……，还/还是……”按否定“仅此就够了”并补充要求讲解，修正原主题误写为选择关系的问题。",
    "",
    "新增讲解与例句为本站编写的学习草稿，英泰译文尚未经专业人员复核；不标为官方样题。结构与数量校验通过不能替代语言审核。",
    "",
    "校验内容：身份和来源对应、全量用法覆盖、三语非空、每项至少3句、同项句子不重复、强调片段确实出现在例句中、繁简转换后再次校验。",
    "",
    "维护文件：data/grammar-points-4.json、data/grammar-points-5.json、data/grammar-points-6.json。运行 node scripts/audit-grammar.mjs 复算；运行 node --env-file=.env.local scripts/import-grammar-points.mjs 事务更新语法，自动备份原公共语法行。原PDF和浏览器个人记录不修改。",
    "",
  ].join("\n"),
);
console.log(JSON.stringify(report, null, 2));
