import { readFile } from "node:fs/promises";
import { simplifyLearningContent } from "../lib/chinese.ts";
import {
  validateGrammarPoints,
  attachGrammarPoints,
  grammarSearchText,
} from "../lib/grammar-content.ts";
export { grammarSearchText };
export const GRAMMAR_CONTENT_VERSION = "hsk2026-grammar-forms-1";
const read = async (name) =>
  JSON.parse(
    await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"),
  );
export async function loadGrammarContent() {
  const [topics, seeds, ...levels] = await Promise.all(
    [
      "grammar",
      "grammar-point-seeds",
      "grammar-points-4",
      "grammar-points-5",
      "grammar-points-6",
    ].map(read),
  );
  const authored = levels.flat();
  validateGrammarPoints(authored, seeds);
  const normalized = simplifyLearningContent(authored);
  validateGrammarPoints(normalized, seeds);
  const byId = new Map(normalized.map((p) => [p.id, p]));
  const points = seeds.map((s) => byId.get(s.id));
  const grammar = attachGrammarPoints(simplifyLearningContent(topics), points);
  const stats = [4, 5, 6].map((level) => {
    const selected = points.filter((p) => p.level === level);
    return {
      level,
      topics: grammar.filter((g) => g.level === level).length,
      points: selected.length,
      examples: selected.reduce((n, p) => n + p.examples.length, 0),
      withThreeExamples: selected.filter((p) => p.examples.length >= 3).length,
      languageReviewed: 0,
    };
  });
  return { grammar, points, stats };
}
