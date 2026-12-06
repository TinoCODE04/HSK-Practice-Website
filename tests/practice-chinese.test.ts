import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  assertChineseQuestion,
  loadPracticeContent,
} from "../scripts/practice-data.mjs";

test("all three practice levels contain Chinese-only question content", async () => {
  const rows = await loadPracticeContent();
  assert.equal(rows.length, 369);
  for (const q of rows) {
    const visible = [
      q.prompt,
      q.passage,
      ...q.options,
      q.explanation,
      ...(q.optionExplanations ?? []),
      q.skill,
    ]
      .filter(Boolean)
      .join("\n");
    assert.doesNotMatch(visible, /[\u0E00-\u0E7F]|\b[A-Za-z]{2,}\b/u, q.id);
    assert.doesNotMatch(visible, /英文释义|泰语释义|英语释义/u, q.id);
  }
});
test("Chinese replacements retain all120 IDs, word meanings, answer positions and record associations", async () => {
  const before = JSON.parse(
    await readFile(
      new URL("./fixtures/practice-word-answer-map.json", import.meta.url),
      "utf8",
    ),
  );
  const definitions = JSON.parse(
    await readFile(
      new URL("../data/external/authored.json", import.meta.url),
      "utf8",
    ),
  );
  const rows = await loadPracticeContent(),
    byId = new Map(rows.map((q) => [q.id, q]));
  const replacements = before.map((old: { id: string }) => byId.get(old.id));
  assert.equal(before.length, 120);
  assert.equal(
    new Set(replacements.map((q: { prompt: string }) => q.prompt)).size,
    120,
  );
  for (const old of before) {
    const q = byId.get(old.id)!;
    assert.equal(q.level, old.level, old.id);
    assert.equal(q.answer, old.answer, old.id);
    assert.deepEqual(q.relatedIds, old.relatedIds, old.id);
    assert.deepEqual(
      q.options,
      old.id.endsWith("-reverse")
        ? old.optionWords.map((word: string) => definitions[word].zh)
        : old.optionWords,
      old.id,
    );
    assert.equal(q.source.language, "zh", old.id);
    assert.equal(q.optionExplanations.length, q.options.length, old.id);
  }
});
test("imports reject English or Thai teaching copy before database writes", () => {
  const q = {
    id: "test",
    prompt: "选择正确的中文词语。",
    options: ["坚持", "安排"],
    explanation: "坚持表示遇到困难仍继续。",
  };
  assert.doesNotThrow(() => assertChineseQuestion(q));
  assert.throws(() =>
    assertChineseQuestion({ ...q, prompt: "Choose the right word" }),
  );
  assert.throws(() =>
    assertChineseQuestion({ ...q, options: ["坚持", "ทำต่อไป"] }),
  );
  assert.throws(() =>
    assertChineseQuestion({ ...q, optionExplanations: ["to continue"] }),
  );
});
