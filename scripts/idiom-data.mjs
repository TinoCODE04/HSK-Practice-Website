import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { toSimplified } from "../lib/chinese.ts";
// Keep this script runnable with native Node TypeScript stripping as well as tsx.
const normalizeSearch = (value) =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export const IDIOM_VERSION = "common-idioms-2026-12-06-trilingual";
export function validateIdiomTranslation(raw, translation) {
  const bilingual = (value) =>
    value &&
    typeof value.en === "string" &&
    /[a-zA-Z]{3}/.test(value.en) &&
    typeof value.th === "string" &&
    /[\u0e00-\u0e7f]/.test(value.th);
  if (
    !bilingual(translation?.definition) ||
    translation.examples?.length !== raw.examples.length ||
    raw.examples.some(
      (example, i) =>
        translation.examples[i]?.text !== example.text ||
        !bilingual(translation.examples[i]),
    )
  )
    throw new Error(`Missing or stale English/Thai translation: ${raw.term}`);
}
export function idiomId(term) {
  return `idiom-${createHash("sha256").update(toSimplified(term.trim())).digest("hex").slice(0, 12)}`;
}
export function idiomSearchText(row) {
  return normalizeSearch(
    toSimplified(
      [
        row.term,
        row.pinyin,
        row.pinyin.replace(/[\s'’]/g, ""),
        row.definition,
        row.definitionEn ?? "",
        row.definitionTh ?? "",
        row.usage,
        row.category,
        ...(row.collocations ?? []),
        ...(row.aliases ?? []),
      ].join(" "),
    ),
  );
}
export async function loadIdiomSources() {
  return JSON.parse(
    await readFile(
      new URL("../data/idiom-sources.json", import.meta.url),
      "utf8",
    ),
  );
}
/** @returns {Promise<import('../lib/types.ts').Idiom[]>} */
export async function loadIdioms() {
  const [batches, manifest, vocabulary, translationBatches] = await Promise.all(
    [
      Promise.all(
        ["a", "b", "c", "extra"].map(async (part) =>
          JSON.parse(
            await readFile(
              new URL(`../data/idioms-${part}.json`, import.meta.url),
              "utf8",
            ),
          ),
        ),
      ),
      loadIdiomSources(),
      readFile(
        new URL("../data/vocabulary.json", import.meta.url),
        "utf8",
      ).then(JSON.parse),
      Promise.all(
        ["a", "b", "c"].map(async (part) =>
          JSON.parse(
            await readFile(
              new URL(
                `../data/idiom-translations-${part}.json`,
                import.meta.url,
              ),
              "utf8",
            ),
          ),
        ),
      ),
    ],
  );
  const translations = {};
  for (const batch of translationBatches)
    for (const [term, translation] of Object.entries(batch)) {
      if (translations[term])
        throw new Error(`Duplicate idiom translation: ${term}`);
      translations[term] = translation;
    }
  const categories = new Set([
    "生活与场景",
    "学习与做事",
    "沟通与合作",
    "情绪与态度",
    "判断与变化",
  ]);
  const tones = new Set(["褒义", "贬义", "中性", "随语境"]);
  const terms = new Set();
  const rows = batches
    .flat()
    .map((raw) => {
      const translation = translations[raw.term];
      validateIdiomTranslation(raw, translation);
      const row = {
        ...raw,
        term: toSimplified(raw.term),
        definition: toSimplified(raw.definition),
        definitionEn: translation.definition.en.trim(),
        definitionTh: translation.definition.th.trim(),
        usage: toSimplified(raw.usage),
        caution: toSimplified(raw.caution),
        collocations: raw.collocations.map(toSimplified),
        examples: raw.examples.map((e, i) => ({
          text: toSimplified(e.text),
          scene: toSimplified(e.scene),
          explanation: toSimplified(e.explanation),
          en: translation.examples[i].en.trim(),
          th: translation.examples[i].th.trim(),
        })),
        expressionType: raw.expressionType ?? "成语",
        aliases: raw.term === "拔苗助长" ? ["揠苗助长"] : [],
      };
      if (terms.has(row.term)) throw new Error(`Duplicate idiom: ${row.term}`);
      terms.add(row.term);
      if (
        !categories.has(row.category) ||
        !tones.has(row.tone) ||
        !["成语", "惯用语", "谚语"].includes(row.expressionType)
      )
        throw new Error(`Invalid idiom classification: ${row.term}`);
      if (
        !row.pinyin ||
        row.definition.length < 12 ||
        row.usage.length < 10 ||
        row.caution.length < 8 ||
        row.collocations.length < 2
      )
        throw new Error(`Incomplete idiom: ${row.term}`);
      if (
        row.examples.length !== 3 ||
        new Set(row.examples.map((e) => e.text)).size !== 3 ||
        row.examples.some(
          (e) =>
            !e.text.includes(row.term) || !e.scene || e.explanation.length < 6,
        )
      )
        throw new Error(
          `Three distinct grounded examples required: ${row.term}`,
        );
      const matches = vocabulary.filter(
        (v) => toSimplified(v.word.replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, "")) === row.term,
      );
      const sources = manifest.sources.flatMap((source) => {
        const pages = Object.entries(source.termsByPage ?? {}).filter(
          ([, names]) => names.includes(row.term),
        );
        if (pages.length)
          return pages.map(([page]) => ({
            id: source.id,
            relation: source.relation,
            locator: `PDF第${page}页${source.locators?.[page] ? ` · ${source.locators[page]}` : ""}`,
          }));
        return source.terms?.includes(row.term)
          ? [{ id: source.id, relation: source.relation }]
          : [];
      });
      for (const match of matches)
        sources.push({
          id: "hsk-2026-syllabus",
          relation: "syllabus-entry",
          locator: `词目序号${match.sourceNumber} · PDF第${match.source?.pdfPage ?? "待核对"}页`,
        });
      sources.push({
        id: "common-idiom-curation",
        relation: "learning-supplement",
      });
      return {
        ...row,
        id: idiomId(row.term),
        vocabularyIds: matches.map((v) => v.id),
        sources,
      };
    })
    .sort(
      (a, b) =>
        normalizeSearch(a.pinyin)
          .replace(/\s/g, "")
          .localeCompare(normalizeSearch(b.pinyin).replace(/\s/g, ""), "en") ||
        a.term.localeCompare(b.term, "zh-CN"),
    );
  return rows.map((row, i) => ({ ...row, order: i + 1 }));
}

export async function upsertIdioms(client, rows, manifest) {
  for (const row of rows)
    await client.query(
      "INSERT INTO idioms(id,term,pinyin,category,sort_order,search_text,body) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO UPDATE SET term=EXCLUDED.term,pinyin=EXCLUDED.pinyin,category=EXCLUDED.category,sort_order=EXCLUDED.sort_order,search_text=EXCLUDED.search_text,body=EXCLUDED.body",
      [
        row.id,
        row.term,
        row.pinyin,
        row.category,
        row.order,
        idiomSearchText(row),
        JSON.stringify(row),
      ],
    );
  for (const source of manifest.sources)
    await client.query(
      "INSERT INTO catalog_sources(id,body) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET body=EXCLUDED.body",
      [source.id, JSON.stringify({ ...source, checkedAt: manifest.checkedAt })],
    );
  await client.query(
    "INSERT INTO app_metadata(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",
    ["idiomContentVersion", JSON.stringify(IDIOM_VERSION)],
  );
}
