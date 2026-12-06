import type { Attempt } from "./types";
export const QUESTION_LABELS: Record<string, string> = {
  grammar: "语法选择",
  grammar_judgment: "表达判断",
  reading: "阅读理解",
  reading_cloze: "阅读选词填空",
  cloze: "选词填空",
  sentence_cloze: "选句填空",
  ordering: "段落排序",
  sentence_ordering: "句子排序",
  vocabulary: "词义辨析",
  collocation: "搭配选择",
  transcript: "听力文字稿学习",
};
export function isCorrectAnswer(
  actual: number | number[],
  expected: number | number[],
) {
  return Array.isArray(actual) && Array.isArray(expected)
    ? actual.length > 0 &&
        actual.length === expected.length &&
        actual.every((n, i) => n === expected[i])
    : typeof actual === "number" && actual === expected;
}
export function answerText(options: string[], answer: number | number[]) {
  return Array.isArray(answer)
    ? answer.map((n) => String.fromCharCode(65 + n)).join(" → ")
    : `${String.fromCharCode(65 + answer)}. ${options[answer] ?? ""}`;
}
export function mistakeGroups(attempts: Attempt[]) {
  const map = new Map<
    string,
    {
      questionId: string;
      level: number;
      type: string;
      errors: number;
      lastWrong: Attempt;
      laterCorrect: boolean;
      resolved: boolean;
    }
  >();
  for (const a of [...attempts].sort((a, b) => a.at.localeCompare(b.at))) {
    const old = map.get(a.questionId);
    if (!a.correct) {
      map.set(a.questionId, {
        questionId: a.questionId,
        level: a.level,
        type: a.type,
        errors: (old?.errors ?? 0) + 1,
        lastWrong: a,
        laterCorrect: false,
        resolved: !!a.resolved,
      });
    } else if (old) old.laterCorrect = true;
  }
  return [...map.values()].sort((a, b) =>
    b.lastWrong.at.localeCompare(a.lastWrong.at),
  );
}
