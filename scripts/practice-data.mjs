import { readFile } from "node:fs/promises";
export function assertChineseQuestion(question) {
  const visible = [
    question.prompt,
    question.passage,
    ...question.options,
    question.explanation,
    ...(question.optionExplanations ?? []),
    question.skill,
  ]
    .filter(Boolean)
    .join("\n");
  if (/[\u0E00-\u0E7F]|\b[A-Za-z]{2,}\b/u.test(visible))
    throw new Error(
      `Practice question content must be Chinese: ${question.id}`,
    );
}
export async function loadPracticeContent() {
  const [base, authored] = await Promise.all(
    ["questions", "practice-authored"].map(async (name) =>
      JSON.parse(
        await readFile(
          new URL(`../data/${name}.json`, import.meta.url),
          "utf8",
        ),
      ),
    ),
  );
  const rows = [...base, ...authored],
    ids = new Set();
  const readingCloze = new Set([
    "q4-017",
    "q5-013",
    "q5-014",
    "q5-015",
    "q6-013",
    "q6-014",
  ]);
  for (const q of rows) {
    if (readingCloze.has(q.id)) q.type = "reading_cloze";
    if (["q4-016", "q6-015"].includes(q.id)) q.type = "sentence_cloze";
  }
  for (const q of rows) {
    if (
      ids.has(q.id) ||
      !q.id ||
      ![4, 5, 6].includes(q.level) ||
      !q.prompt ||
      !q.explanation ||
      !Array.isArray(q.options) ||
      q.options.length < 2 ||
      new Set(q.options).size !== q.options.length
    )
      throw new Error(`Invalid or duplicate practice: ${q.id}`);
    ids.add(q.id);
    assertChineseQuestion(q);
    const answers = Array.isArray(q.answer) ? q.answer : [q.answer];
    if (
      !answers.every(
        (n) => Number.isInteger(n) && n >= 0 && n < q.options.length,
      ) ||
      new Set(answers).size !== answers.length ||
      (Array.isArray(q.answer) && q.answer.length !== q.options.length)
    )
      throw new Error(`Invalid answer: ${q.id}`);
    if (
      q.optionExplanations &&
      (q.optionExplanations.length !== q.options.length ||
        q.optionExplanations.some((s) => !s))
    )
      throw new Error(`Missing option reasoning: ${q.id}`);
  }
  return rows;
}
