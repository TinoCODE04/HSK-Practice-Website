import { readFile, writeFile } from "node:fs/promises";
const read = async (name) =>
  JSON.parse(
    await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"),
  );
const base = (await read("questions")).filter((q) => !q.generatedBy);
const grammar = await read("grammar"),
  vocabulary = await read("vocabulary"),
  authored = await read("external/authored");
const generated = [];
// Each syllabus topic receives a short judgment exercise based on its authored
// error/correction pair. The full correction is disclosed after submission.
for (const [i, g] of grammar.entries()) {
  const error = g.commonErrors?.[0];
  if (!error) continue;
  const correct = i % 2 === 0;
  generated.push({
    id: `practice-${g.id}`,
    level: g.level,
    type: "grammar_judgment",
    prompt: `判断下面的表达是否正确：\n${correct ? error.correct : error.wrong}`,
    options: ["表达正确", "表达有语法或用词问题"],
    answer: correct ? 0 : 1,
    explanation: `正确表达：${error.correct}\n${error.explanation}`,
    relatedIds: [g.id],
    sourceKind: "original",
    generatedBy: "syllabus-grammar-check-v1",
    source: { kind: "authored-error-pair", grammarId: g.id },
  });
}
const selected = vocabulary.filter((v) => authored[v.word]);
const nearMeanings = [
  ["改善", "提高", "促进", "调整"],
  ["沟通", "协调"],
  ["保护", "维护"],
  ["负责", "承担"],
  ["实践", "执行"],
];
for (const v of selected) {
  const own = authored[v.word];
  const others = selected.filter(
    (w) =>
      w.id !== v.id &&
      authored[w.word].zh !== own.zh &&
      !nearMeanings.some(
        (group) => group.includes(v.word) && group.includes(w.word),
      ),
  );
  const start = v.sourceNumber % others.length;
  const optionWords = [0, 1, 2].map(
    (offset) => others[(start + offset) % others.length].word,
  );
  const correct = v.sourceNumber % 4;
  optionWords.splice(correct, 0, v.word);
  const clue = own.zh.split(/[。；]/u)[0] + "。";
  const example = own.examples[0].zh;
  if (!example.includes(v.word))
    throw new Error(`Missing target word in Chinese example: ${v.id}`);
  // Legacy suffixes are opaque stable IDs, retained so previous answer indices,
  // favorites and notes continue to refer to the same word and option meanings.
  const formats = [
    {
      suffix: "en",
      direction: "definition-to-word",
      wordOptions: true,
      prompt: `根据中文解释，选择对应的词语：\n${clue}`,
    },
    {
      suffix: "en-reverse",
      direction: "word-to-definition",
      wordOptions: false,
      prompt: `下面哪一项最准确地解释了“${v.word}”的意思？`,
    },
    {
      suffix: "th",
      direction: "context-to-word",
      wordOptions: true,
      prompt: `根据句子和中文意思提示，选择适合填入括号的词语。\n${example.replaceAll(v.word, "（　）")}\n意思提示：${clue}`,
    },
    {
      suffix: "th-reverse",
      direction: "example-to-definition",
      wordOptions: false,
      prompt: `结合例句，理解“${v.word}”的含义：\n${own.examples[1].zh}\n哪项解释与句中用法相符？`,
    },
  ];
  for (const format of formats) {
    generated.push({
      id: `practice-${v.id}-${format.suffix}`,
      level: Math.max(4, v.level),
      type: "vocabulary",
      skill: format.wordOptions ? "中文释义与语境选词" : "中文词义与例句理解",
      prompt: format.prompt,
      options: format.wordOptions
        ? optionWords
        : optionWords.map((word) => authored[word].zh),
      answer: correct,
      explanation: `答案对应“${v.word}”。${own.zh}${format.direction.includes("context") || format.direction.includes("example") ? `\n例句：${format.direction.includes("example") ? own.examples[1].zh : example}` : ""}`,
      optionExplanations: optionWords.map((word, i) =>
        i === correct
          ? `“${word}”符合题意：${authored[word].zh}`
          : `这一项对应“${word}”：${authored[word].zh}与题干所需的含义不同。`,
      ),
      relatedIds: [v.id],
      sourceKind: "original",
      generatedBy: "authored-chinese-practice-v2",
      source: {
        kind: "authored-chinese-practice",
        language: "zh",
        direction: format.direction,
        wordLevel: v.level,
        version: "hsk-practice-zh-2026-12-06",
      },
    });
  }
}
const rows = [...base, ...generated];
if (new Set(rows.map((q) => q.id)).size !== rows.length)
  throw new Error("Duplicate practice IDs");
await writeFile(
  new URL("../data/questions.json", import.meta.url),
  JSON.stringify(rows, null, 2) + "\n",
);
console.log(
  `Practice bank: ${base.length} authored/sample questions + ${generated.length} attributed exercises = ${rows.length}.`,
);
