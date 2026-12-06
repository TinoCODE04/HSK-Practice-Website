import { writeFile } from "node:fs/promises";
import { loadIdioms, IDIOM_VERSION } from "./idiom-data.mjs";
const rows = await loadIdioms();
const countBy = (key) =>
  Object.fromEntries(
    [...new Set(rows.map((row) => row[key]))].map((value) => [
      value,
      rows.filter((row) => row[key] === value).length,
    ]),
  );
const report = {
  version: IDIOM_VERSION,
  entries: rows.length,
  examples: rows.reduce((n, row) => n + row.examples.length, 0),
  translatedDefinitions: rows.filter(
    (row) => row.definitionEn && row.definitionTh,
  ).length,
  translatedExamples: rows.reduce(
    (n, row) =>
      n + row.examples.filter((example) => example.en && example.th).length,
    0,
  ),
  categories: countBy("category"),
  expressionTypes: countBy("expressionType"),
  syllabusMatches: rows.filter((row) => row.vocabularyIds.length).length,
  officialSampleAppearances: rows.filter((row) =>
    row.sources.some((source) => source.relation === "sample-option"),
  ).length,
  pdfMatches: rows.filter((row) =>
    row.sources.some((source) => source.id === "chinese-boost-user-idioms-pdf"),
  ).length,
  explanationGaps: rows.filter(
    (row) =>
      !row.definition ||
      !row.usage ||
      !row.caution ||
      row.examples.length !== 3,
  ).length,
  exampleAuthorship:
    "Original contextual teaching examples; not quotations or exam questions.",
  review:
    "Internal content and schema review completed; no claim of independent professional linguistic certification.",
};
await writeFile(
  new URL("../data/idioms-coverage.json", import.meta.url),
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report, null, 2));
