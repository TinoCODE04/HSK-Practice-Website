import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { simplifyLearningContent } from "../lib/chinese";
import {
  validateGrammarPoints,
  attachGrammarPoints,
  grammarSearchText,
} from "../lib/grammar-content";
import type { Grammar, GrammarPoint } from "../lib/types";
const seed = {
  id: "g5-001-f-a",
  topicId: "g5-001",
  level: 5,
  sourceForm: "—头",
  source: { id: "hsk-2026-syllabus", pdfPage: 309, printedPage: 307 },
};
const point = {
  ...seed,
  title: "后缀“头”",
  pattern: "名词／动词＋头",
  zh: "构成名词。",
  en: "A suffix forming nouns.",
  th: "คำต่อท้ายที่สร้างคำนาม",
  examples: [
    {
      zh: "这种办法很有看头。",
      en: "This approach is interesting.",
      th: "วิธีนี้น่าสนใจ",
      focus: ["看头"],
    },
    {
      zh: "大家一起分享成功的甜头。",
      en: "We share the benefits of success.",
      th: "ทุกคนแบ่งปันผลดีจากความสำเร็จ",
      focus: ["甜头"],
    },
    {
      zh: "桌上放着一块石头。",
      en: "A stone is on the table.",
      th: "มีก้อนหินอยู่บนโต๊ะ",
      focus: ["石头"],
    },
  ],
} as GrammarPoint;
test("every syllabus form needs distinct trilingual examples and matching provenance", () => {
  assert.equal(validateGrammarPoints([point], [seed]).length, 1);
  for (const bad of [
    { ...point, examples: point.examples.slice(0, 2) },
    {
      ...point,
      examples: [point.examples[0], point.examples[0], point.examples[2]],
    },
    {
      ...point,
      examples: point.examples.map((e, i) => (i ? e : { ...e, th: "" })),
    },
    {
      ...point,
      examples: point.examples.map((e, i) =>
        i ? e : { ...e, focus: ["不存在的片段"] },
      ),
    },
    { ...point, topicId: "g5-002" },
    { ...point, source: { ...point.source, printedPage: 999 } },
  ])
    assert.throws(() => validateGrammarPoints([bad], [seed]));
  assert.throws(() => validateGrammarPoints([], [seed]));
  assert.throws(() => validateGrammarPoints([point, point], [seed]));
});
test("adding form details preserves the original topic identity and examples", () => {
  const topic = {
    id: "g5-001",
    level: 5,
    title: "后缀",
    zh: "原讲解",
    en: "Original",
    th: "เดิม",
    category: "语素",
    pattern: "—头",
    examples: [{ zh: "原例句", en: "original", th: "เดิม" }],
    source: seed.source,
  } as Grammar;
  const output = attachGrammarPoints([topic], [point]);
  assert.equal(output[0].id, topic.id);
  assert.equal(output[0].examples, topic.examples);
  assert.equal(output[0].points?.[0].id, point.id);
  assert.equal(topic.points, undefined);
  const search = grammarSearchText({
    ...output[0],
    points: [{ ...point, title: "较为", en: "Café comparison" }],
  });
  assert.ok(search.includes("cafe comparison"));
  assert.ok(search.includes("คำต่อท้าย".normalize("NFKD")));
  assert.ok(search.includes("较为"));
});
test("the complete HSK4–6 authored catalog covers every stable syllabus form", () => {
  const read = (name: string) =>
    JSON.parse(
      readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"),
    );
  const seeds = read("grammar-point-seeds"),
    points = [4, 5, 6].flatMap((level) =>
      read(`grammar-points-${level}`),
    ) as GrammarPoint[];
  validateGrammarPoints(points, seeds);
  const normalized = simplifyLearningContent(points);
  validateGrammarPoints(normalized, seeds);
  assert.deepEqual(
    [4, 5, 6].map((l) => normalized.filter((p) => p.level === l).length),
    [180, 130, 81],
  );
  assert.deepEqual(
    [4, 5, 6].map((l) =>
      normalized
        .filter((p) => p.level === l)
        .reduce((n, p) => n + p.examples.length, 0),
    ),
    [540, 390, 244],
  );
  const topics = attachGrammarPoints(read("grammar"), normalized);
  assert.equal(topics.length, 89);
  assert.ok(topics.every((g) => g.points?.length));
  const suffix = normalized.find((p) => p.topicId === "g5-001")!;
  assert.ok(
    suffix.examples.every((e) => e.focus?.some((f) => f.includes("头"))),
  );
  assert.ok(
    normalized
      .filter((p) => p.topicId === "g5-003")
      .every((p) => p.examples.length >= 3),
  );
  assert.ok(
    normalized.every((p) => p.quality?.status === "authored-unreviewed"),
  );
  assert.equal(
    (read("grammar") as Grammar[])
      .find((g) => g.id === "g5-028")
      ?.zh.includes("强调选项"),
    false,
  );
});
