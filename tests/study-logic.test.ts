import test from "node:test";
import assert from "node:assert/strict";
import { isCorrectAnswer, mistakeGroups } from "../lib/study-logic";
test("ordering answers preserve exact order", () => {
  assert.equal(isCorrectAnswer([2, 0, 1], [2, 0, 1]), true);
  assert.equal(isCorrectAnswer([0, 1, 2], [2, 0, 1]), false);
  assert.equal(isCorrectAnswer(0, 0), true);
  assert.equal(isCorrectAnswer([], []), false);
});
test("mistakes retain errors, counts and later successes", () => {
  const base = {
    questionId: "q1",
    level: 5,
    type: "reading",
    answer: 0,
    at: "2026-12-01T00:00:00Z",
  };
  const rows = mistakeGroups([
    { ...base, id: "1", correct: false },
    { ...base, id: "2", correct: false },
    { ...base, id: "3", correct: true, at: "2026-12-02T00:00:00Z" },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].errors, 2);
  assert.equal(rows[0].laterCorrect, true);
  assert.equal(rows[0].resolved, false);
});
