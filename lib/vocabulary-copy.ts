import { headword } from "./headword";

export type ChineseDefinitionSense = {
  meaning: string;
  examples: string[];
};

/** Display typography only: keep the quoted words and the original corpus intact. */
export function normalizeChineseTypography(text: string): string {
  return text.replace(
    /[「」『』]/gu,
    (mark) => ({ "「": "“", "」": "”", "『": "‘", "』": "’" })[mark]!,
  );
}

function dictionaryText(text: string, word: string): string {
  const label = headword(word).text;
  return normalizeChineseTypography(text)
    .replace(/[~～]/gu, (mark, offset: number, source: string) => {
      // A range such as 3~5 is not a headword placeholder. Two placeholders
      // (e.g. 多~~他) intentionally yield a reduplicated word: 多安慰安慰他.
      const before = source.slice(0, offset),
        after = source.slice(offset + 1);
      return /[0-9０-９]\s*$/u.test(before) && /^\s*[0-9０-９]/u.test(after)
        ? mark
        : label;
    })
    .replace(
      /[［【\[]((?:近|反)(?:义词)?)[］】\]]([^。；\n]*)/gu,
      (_, relation: string, terms: string) =>
        `${relation.startsWith("反") ? "反义词" : "近义词"}：${terms.replace(/\s*[|｜]\s*/gu, "、")}`,
    );
}

function cleanSeparators(text: string): string {
  // A dictionary bar separates items/examples; it does not always mean “or”.
  return text.replace(/\s*[|｜]\s*/gu, "；").trim();
}

/** Conservatively format reliable dictionary boundaries, without rewriting meanings. */
export function formatChineseDefinition(
  text: string,
  word: string,
): ChineseDefinitionSense[] {
  return dictionaryText(text, word)
    .split(/(?<=[。！？!?])\s*[；;]\s*|\r?\n+/u)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const markers = Array.from(
        part.matchAll(/(?:例如|例|如)[：:]|例如(?=[\u3400-\u9fff“‘（])/gu),
      );
      // Multiple embedded gloss/example pairs are ambiguous. Preserve their
      // sequence instead of incorrectly labeling another definition as an example.
      if (markers.length !== 1)
        return { meaning: cleanSeparators(part), examples: [] };
      const marker = markers[0];
      const exampleText = part.slice(marker.index + marker[0].length);
      if (!exampleText.trim())
        return { meaning: cleanSeparators(part), examples: [] };
      return {
        meaning: cleanSeparators(part.slice(0, marker.index)).replace(
          /[，,：:]\s*$/u,
          "",
        ),
        examples: exampleText
          .split(/[|｜]/u)
          .map((example) => example.trim())
          .filter(Boolean),
      };
    });
}
