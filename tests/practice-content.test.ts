import test from "node:test";
import assert from "node:assert/strict";
import { loadPracticeContent } from "../scripts/practice-data.mjs";
import { readFile } from "node:fs/promises";
test("all levels have substantive authored practice across six skills with option-by-option reasoning", async () => {
  const rows = await loadPracticeContent();
  const vocabulary = JSON.parse(
    await readFile(new URL("../data/vocabulary.json", import.meta.url), "utf8"),
  );
  assert.equal(rows.length, 369);
  for (const level of [4, 5, 6]) {
    const fresh = rows.filter((q) => q.id.startsWith(`exercise${level}-`));
    assert.equal(fresh.length, 36);
    for (const type of [
      "cloze",
      "collocation",
      "grammar",
      "sentence_cloze",
      "reading",
    ])
      assert.ok(fresh.filter((q) => q.type === type).length >= 6);
    const choices = fresh.filter((q) => !Array.isArray(q.answer));
    assert.ok(new Set(choices.map((q) => q.answer)).size === 4);
    for (const q of choices) {
      assert.equal(q.sourceKind, "original");
      assert.equal(q.optionExplanations?.length, q.options.length);
      assert.ok(q.optionExplanations!.every((s: string) => s.length >= 6));
      if (["cloze", "collocation"].includes(q.type)) {
        const related = vocabulary.find(
          (v: { id: string }) => v.id === q.relatedIds[0],
        );
        assert.ok(related && related.level <= level, q.id);
        assert.equal(
          related.word.replace(/[0-9¹²³⁴⁵⁶⁷⁸⁹⁰]/gu, ""),
          q.options[q.answer as number],
        );
      }
    }
    assert.equal(new Set(fresh.map((q) => q.prompt + q.passage)).size, 36);
  }
});
