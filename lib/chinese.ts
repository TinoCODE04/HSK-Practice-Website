import { Converter } from "opencc-js";

// Expand mixed simplified/traditional input to one script before contextual
// tw→cn conversion. Direct repeated tw→cn misreads 显著 / 著称 in OpenCC 1.4.2.
const traditional = Converter({ from: "cn", to: "t" });
const convert = Converter({ from: "tw", to: "cn" });
export const CHINESE_NORMALIZATION = {
  script: "simplified",
  converter: "opencc-js@1.4.2",
  profile: "cn-t-tw-cn",
};
export const toSimplified = (text: string): string =>
  convert(traditional(text)).replace(/揹/g, "背");
const textFields = new Set([
  "zh",
  "title",
  "pattern",
  "category",
  "compare",
  "wrong",
  "correct",
  "explanation",
  "name",
  "description",
  "prompt",
  "passage",
  "referenceAnswer",
  "imageAlt",
  "note",
  "topic",
  "focus",
  "text",
  "answer",
]);
const textArrays = new Set([
  "focus",
  "collocations",
  "sourceItems",
  "outline",
  "checklist",
  "tips",
  "samplePrompts",
  "options",
  "steps",
  "pitfalls",
  "optionExplanations",
]);
const originalFields = new Set([
  "source",
  "sources",
  "enSource",
  "pinyinSource",
  "translationSources",
  "languageNormalization",
]);

/** Public teaching copy only. Canonical word/character identities, translations,
 * original attribution, paths and personal browser records are not rewritten. */
export function simplifyLearningContent<T>(input: T): T {
  function walk(value: unknown, key = ""): unknown {
    if (typeof value === "string")
      return textFields.has(key) ? toSimplified(value) : value;
    if (Array.isArray(value))
      return value.map((item) =>
        typeof item === "string" && textArrays.has(key)
          ? toSimplified(item)
          : walk(item),
      );
    if (!value || typeof value !== "object") return value;
    const out: Record<string, unknown> = {};
    for (const [name, child] of Object.entries(value))
      out[name] = originalFields.has(name)
        ? structuredClone(child)
        : walk(child, name);
    if (Array.isArray(out.examples)) {
      const examples = new Map<string, Record<string, unknown>>();
      for (const example of out.examples) {
        if (!example || typeof example !== "object") continue;
        const row = example as Record<string, unknown>;
        const text =
          typeof row.zh === "string" ? row.zh.replace(/\s/g, "") : "";
        if (!text) continue;
        const old = examples.get(text);
        const score = (r: Record<string, unknown>) =>
          Number(!!r.en) + Number(!!r.th);
        if (!old || score(row) > score(old)) examples.set(text, row);
      }
      const removed = out.examples.length - examples.size;
      out.examples = [...examples.values()];
      if (
        removed &&
        examples.size < 3 &&
        out.quality &&
        typeof out.quality === "object"
      ) {
        const quality = out.quality as Record<string, unknown>;
        quality.complete = false;
        quality.issues = [
          ...new Set([
            ...(Array.isArray(quality.issues) ? quality.issues : []),
            "fewer-than-three-distinct-simplified-examples",
          ]),
        ];
      }
    }
    return out;
  }
  return walk(input) as T;
}
