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
  for (const language of ["en", "th"]) {
    const others = selected.filter(
      (w) =>
        w.id !== v.id &&
        authored[w.word][language] !== own[language] &&
        !nearMeanings.some(
          (group) => group.includes(v.word) && group.includes(w.word),
        ),
    );
    const start = v.sourceNumber % others.length,
      distractors = [0, 1, 2].map(
        (offset) => others[(start + offset) % others.length],
      );
    const correct = v.sourceNumber % 4,
      options = distractors.map((w) => w.word);
    options.splice(correct, 0, v.word);
    generated.push({
      id: `practice-${v.id}-${language}`,
      level: Math.max(4, v.level),
      type: "vocabulary",
      prompt: `请选择符合以下${language === "th" ? "泰语" : "英文"}释义的中文词语：\n${own[language]}`,
      options,
      answer: correct,
      explanation: `答案是“${v.word}”：${own.zh}\n${distractors.map((w) => `“${w.word}”：${authored[w.word].zh}`).join("\n")}`,
      relatedIds: [v.id],
      sourceKind: "original",
      generatedBy: "authored-gloss-choice-v1",
      source: { kind: "authored-gloss", language, wordLevel: v.level },
    });
    const meanings = distractors.map((w) => authored[w.word][language]);
    meanings.splice(correct, 0, own[language]);
    generated.push({
      id: `practice-${v.id}-${language}-reverse`,
      level: Math.max(4, v.level),
      type: "vocabulary",
      prompt: `请选择“${v.word}”最准确的${language === "th" ? "泰语" : "英文"}释义：`,
      options: meanings,
      answer: correct,
      explanation: `“${v.word}”：${own.zh}\n${distractors.map((w) => `其他释义对应“${w.word}”：${authored[w.word].zh}`).join("\n")}`,
      relatedIds: [v.id],
      sourceKind: "original",
      generatedBy: "authored-gloss-choice-v1",
      source: {
        kind: "authored-gloss",
        language,
        direction: "Chinese-to-meaning",
        wordLevel: v.level,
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
