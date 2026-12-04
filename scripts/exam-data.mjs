import { readFile } from "node:fs/promises";

const read = async (name) =>
  JSON.parse(
    await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"),
  );

/** @returns {Promise<import('../lib/types').Exam[]>} */
export async function loadExamContent() {
  const [exams, details, manifest] = await Promise.all([
    read("exams"),
    read("exam-guides"),
    read("sources"),
  ]);
  const source = manifest.sources.find(
    (s) => s.id === "hsk-2026-structure-samples",
  );
  if (source?.sha256 !== details.sourceSha256)
    throw new Error(
      "Exam guide PDF version does not match its source manifest.",
    );
  const ids = new Set();
  for (const exam of exams) {
    exam.guideVersion = details.version;
    for (const section of exam.sections) {
      const guides = details.levels[exam.level]?.[section.name];
      if (!Array.isArray(guides) || guides.length !== section.parts.length)
        throw new Error(
          `Incomplete exam guide: HSK${exam.level} ${section.name}`,
        );
      section.parts.forEach((part, i) => {
        const guide = guides[i];
        const id = `exam-${exam.level}-${{ 听力: "listening", 阅读: "reading", 写作: "writing" }[section.name]}-${i + 1}`;
        if (
          ids.has(id) ||
          !guide.range ||
          !guide.focus ||
          !guide.steps?.length ||
          !guide.pitfalls?.length ||
          (!guide.sample?.answer && !guide.writingTaskId)
        )
          throw new Error(`Invalid exam guide: ${id}`);
        ids.add(id);
        part.guide = { id, ...guide };
      });
    }
  }
  if (ids.size !== 22)
    throw new Error("All 22 written-exam parts must have guides.");
  return exams;
}
