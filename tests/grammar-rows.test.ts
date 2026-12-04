import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { syllabusRows, rowSummary } from "../lib/grammar-rows";
import { attachGrammarPoints } from "../lib/grammar-content";
import type { Grammar, GrammarPoint } from "../lib/types";
const read = (name: string) =>
  JSON.parse(
    readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"),
  );
const topics = attachGrammarPoints(
  read("grammar") as Grammar[],
  [4, 5, 6].flatMap((l) => read(`grammar-points-${l}`)) as GrammarPoint[],
);
const rows = topics.flatMap(syllabusRows);
test("syllabus row blocks include every usage once and preserve legacy topic IDs", () => {
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  assert.ok(topics.every((t) => rows.some((r) => r.id === t.id)));
  const ids = rows.flatMap((r) => r.points!.map((p) => p.id));
  assert.equal(ids.length, 391);
  assert.equal(new Set(ids).size, 391);
  assert.ok(rows.every((r) => r.points!.every((p) => p.examples.length >= 3)));
  assert.ok(rows.every((r) => !("points" in rowSummary(r))));
});
test("HSK5 rows use original content and do not merge distinct table lines", () => {
  const pronouns = rows.find((r) => r.title === "彼此、如此、本")!;
  assert.ok(pronouns);
  assert.equal(pronouns.points!.length, 3);
  assert.equal(rowSummary(pronouns).exampleCount, 9);
  const nouns = rows.find((r) => r.title.startsWith("册、朵、届"))!;
  assert.equal(nouns.points!.length, 15);
  assert.ok(!nouns.points!.some((p) => p.sourceForm === "眼"));
  assert.ok(
    rows.some((r) => r.title === "眼" && r.originalTopicId === "g5-003"),
  );
  assert.ok(rows.some((r) => r.title === "老是、通常、时常"));
  assert.ok(rows.some((r) => r.title === "尽量、亲自"));
  assert.ok(rows.some((r) => r.title === "……，为的是……"));
  assert.ok(rows.some((r) => r.title === "没有……就没有……"));
});
test("HSK4 and HSK6 follow the same row grouping", () => {
  assert.ok(rows.some((r) => r.title === "各、各位、各种、任何、此"));
  assert.ok(rows.some((r) => r.title === "超—、多—、反—、无—、亚—、准—"));
  assert.ok(rows.some((r) => r.title === "啦、嘛" && r.points!.length === 2));
});
