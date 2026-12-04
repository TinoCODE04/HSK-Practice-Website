import type { Grammar, GrammarPoint, SourceRef } from "./types";
type Seed = {
  id: string;
  topicId: string;
  level: number;
  sourceForm: string;
  source: SourceRef;
};
const filled = (value: unknown): value is string =>
  typeof value === "string" && !!value.trim();
export function validateGrammarPoints(
  input: unknown[],
  seeds: Seed[],
): GrammarPoint[] {
  const expected = new Map(seeds.map((seed) => [seed.id, seed]));
  const seen = new Set<string>();
  for (const value of input) {
    if (!value || typeof value !== "object")
      throw new Error("Invalid grammar form record");
    const point = value as GrammarPoint,
      seed = expected.get(point.id);
    if (!seed || seen.has(point.id))
      throw new Error(`Unknown or duplicate grammar form: ${point.id}`);
    seen.add(point.id);
    if (
      point.topicId !== seed.topicId ||
      point.level !== seed.level ||
      point.sourceForm !== seed.sourceForm
    )
      throw new Error(`Grammar identity mismatch: ${point.id}`);
    if (
      !point.source ||
      point.source.id !== seed.source.id ||
      point.source.printedPage !== seed.source.printedPage ||
      point.source.pdfPage !== seed.source.pdfPage
    )
      throw new Error(`Grammar source mismatch: ${point.id}`);
    for (const key of ["title", "pattern", "zh", "en", "th"] as const)
      if (!filled(point[key]) || /TODO|待补|待填写/i.test(point[key]))
        throw new Error(`Missing grammar ${key}: ${point.id}`);
    if (!Array.isArray(point.examples) || point.examples.length < 3)
      throw new Error(`Three examples required: ${point.id}`);
    const sentences = new Set<string>();
    for (const example of point.examples) {
      if (
        !example ||
        !["zh", "en", "th"].every((key) =>
          filled(example[key as "zh" | "en" | "th"]),
        )
      )
        throw new Error(`Incomplete trilingual example: ${point.id}`);
      const normalized = example.zh.replace(/[\s，。！？,.!?“”"'‘’]/g, "");
      if (sentences.has(normalized))
        throw new Error(`Duplicate grammar example: ${point.id}`);
      sentences.add(normalized);
      if (
        !Array.isArray(example.focus) ||
        !example.focus.length ||
        !example.focus.every(
          (term) => filled(term) && example.zh.includes(term),
        )
      )
        throw new Error(`Invalid example focus: ${point.id}`);
    }
  }
  if (seen.size !== expected.size)
    throw new Error(
      `Missing grammar forms: ${[...expected.keys()].filter((id) => !seen.has(id)).join(", ")}`,
    );
  return input as GrammarPoint[];
}
export function attachGrammarPoints(
  topics: Grammar[],
  points: GrammarPoint[],
): Grammar[] {
  const groups = new Map<string, GrammarPoint[]>();
  for (const point of points) {
    const rows = groups.get(point.topicId) ?? [];
    rows.push(point);
    groups.set(point.topicId, rows);
  }
  for (const id of groups.keys())
    if (!topics.some((topic) => topic.id === id))
      throw new Error(`Unknown grammar topic: ${id}`);
  return topics.map((topic) => ({
    ...topic,
    points: groups.get(topic.id) ?? [],
  }));
}
export function grammarSearchText(topic: Grammar): string {
  return [
    topic.title,
    topic.pattern,
    topic.category,
    topic.zh,
    topic.en,
    topic.th,
    ...(topic.sourceItems ?? []),
    ...(topic.points ?? []).flatMap((point) => [
      point.title,
      point.sourceForm,
      point.pattern,
      point.zh,
      point.en,
      point.th,
    ]),
  ]
    .join(" ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
