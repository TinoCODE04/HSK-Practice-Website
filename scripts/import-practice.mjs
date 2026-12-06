import pg from "pg";
import { mkdir, writeFile } from "node:fs/promises";
import { loadPracticeContent } from "./practice-data.mjs";
import { simplifyLearningContent } from "../lib/chinese.ts";
const rows = (await loadPracticeContent()).map(simplifyLearningContent);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  const previous = await client.query(
    "SELECT id,body FROM questions ORDER BY id",
  );
  const dir = new URL("../../tmp/practice-module-qa/", import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL(`before-${Date.now()}.json`, dir),
    JSON.stringify(previous.rows),
  );
  await client.query("BEGIN");
  for (const q of rows)
    await client.query(
      "INSERT INTO questions(id,level,type,body) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET level=EXCLUDED.level,type=EXCLUDED.type,body=EXCLUDED.body",
      [q.id, q.level, q.type, JSON.stringify(q)],
    );
  await client.query("COMMIT");
  console.log(
    JSON.stringify({
      total: rows.length,
      levels: [4, 5, 6].map((level) => ({
        level,
        count: rows.filter((q) => q.level === level).length,
      })),
    }),
  );
} catch (e) {
  await client.query("ROLLBACK").catch(() => {});
  throw e;
} finally {
  await client.end();
}
