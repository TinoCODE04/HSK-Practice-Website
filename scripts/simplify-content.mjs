import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import {
  simplifyLearningContent,
  CHINESE_NORMALIZATION,
} from "../lib/chinese.ts";

const normalize = (s) =>
  String(s ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
const tables = ["vocabulary", "grammar", "characters", "exams", "questions"];
try {
  await client.connect();
  await client.query("BEGIN");
  const changes = [];
  const counts = {};
  for (const table of tables) {
    // Identifiers come exclusively from the fixed allowlist above.
    const { rows } = await client.query(`SELECT * FROM ${table} FOR UPDATE`);
    counts[table] = 0;
    for (const row of rows) {
      const body = simplifyLearningContent(row.body);
      if (JSON.stringify(body) !== JSON.stringify(row.body)) {
        changes.push({ table, row, body });
        counts[table]++;
      }
    }
  }
  let backup = null;
  if (changes.length) {
    const directory = new URL("../../tmp/", import.meta.url);
    await mkdir(directory, { recursive: true });
    const path = new URL(
      `chinese-content-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
      directory,
    );
    await writeFile(
      path,
      JSON.stringify({
        formatVersion: 1,
        createdAt: new Date().toISOString(),
        purpose: "Public content before simplified Chinese normalization",
        rows: changes.map(({ table, row }) => ({ table, row })),
      }),
      "utf8",
    );
    backup = fileURLToPath(path);
  }
  for (const { table, row, body } of changes) {
    if (table === "vocabulary") {
      const search = normalize(
        [
          body.word,
          body.pinyin,
          normalize(body.pinyin).replace(/[\s’']/g, ""),
          body.zh,
          body.en,
          body.th,
          body.pos,
          body.topic,
          ...(body.collocations ?? []),
        ].join(" "),
      );
      await client.query(
        "UPDATE vocabulary SET body=$1,topic=$2,search_text=$3 WHERE id=$4",
        [JSON.stringify(body), body.topic ?? "", search, row.id],
      );
    } else if (table === "grammar") {
      const search = normalize(
        [
          body.title,
          body.pattern,
          body.zh,
          body.en,
          body.th,
          body.category,
        ].join(" "),
      );
      await client.query(
        "UPDATE grammar SET body=$1,title=$2,search_text=$3 WHERE id=$4",
        [JSON.stringify(body), body.title, search, row.id],
      );
    } else if (table === "exams")
      await client.query("UPDATE exams SET body=$1 WHERE level=$2", [
        JSON.stringify(body),
        row.level,
      ]);
    else
      await client.query(`UPDATE ${table} SET body=$1 WHERE id=$2`, [
        JSON.stringify(body),
        row.id,
      ]);
  }
  await client.query(
    "INSERT INTO app_metadata(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",
    ["chineseScript", JSON.stringify(CHINESE_NORMALIZATION)],
  );
  await client.query("COMMIT");
  console.log(
    JSON.stringify({ updated: counts, total: changes.length, backup }, null, 2),
  );
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}
