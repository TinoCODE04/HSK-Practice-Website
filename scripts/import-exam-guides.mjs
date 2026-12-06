import pg from "pg";
import { mkdir, writeFile } from "node:fs/promises";
import { loadExamContent } from "./exam-data.mjs";
import { loadPracticeContent } from "./practice-data.mjs";
import { simplifyLearningContent } from "../lib/chinese.ts";

const exams = (await loadExamContent()).map(simplifyLearningContent);
const adaptedIds = new Set(["q4-016", "q4-017", "q6-015"]);
const questions = (await loadPracticeContent())
  .filter((q) => adaptedIds.has(q.id))
  .map(simplifyLearningContent);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  const previous = await client.query(
    "SELECT level, body FROM exams ORDER BY level",
  );
  const previousQuestions = await client.query(
    "SELECT id, body FROM questions WHERE id=ANY($1::text[])",
    [[...adaptedIds]],
  );
  const backup = new URL(
    `../../tmp/exam-guide-qa/before-${Date.now()}.json`,
    import.meta.url,
  );
  await mkdir(new URL("../../tmp/exam-guide-qa/", import.meta.url), {
    recursive: true,
  });
  await writeFile(
    backup,
    JSON.stringify(
      { exams: previous.rows, questions: previousQuestions.rows },
      null,
      2,
    ),
  );
  await client.query("BEGIN");
  for (const exam of exams)
    await client.query(
      "INSERT INTO exams(level,body) VALUES($1,$2) ON CONFLICT(level) DO UPDATE SET body=EXCLUDED.body",
      [exam.level, JSON.stringify(exam)],
    );
  for (const q of questions)
    await client.query("UPDATE questions SET body=$2,type=$3 WHERE id=$1", [
      q.id,
      JSON.stringify(q),
      q.type,
    ]);
  await client.query("COMMIT");
  console.log(
    JSON.stringify({
      exams: exams.length,
      parts: exams.flatMap((e) => e.sections.flatMap((s) => s.parts)).length,
      adaptedLabels: questions.length,
    }),
  );
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}
