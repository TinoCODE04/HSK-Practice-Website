import { mkdir, writeFile } from "node:fs/promises";
import pg from "pg";
import { isDeepStrictEqual } from "node:util";
import {
  loadGrammarContent,
  grammarSearchText,
  GRAMMAR_CONTENT_VERSION,
} from "./grammar-data.mjs";
const content = await loadGrammarContent();
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  await client.query("BEGIN");
  const { rows } = await client.query(
    "SELECT id,body,search_text FROM grammar ORDER BY id FOR UPDATE",
  );
  if (
    rows.length !== content.grammar.length ||
    rows.some((r) => !content.grammar.some((g) => g.id === r.id))
  )
    throw new Error(
      "Grammar topic identities do not match the syllabus catalog",
    );
  const backupDir = new URL("../../tmp/grammar-audit/", import.meta.url);
  await mkdir(backupDir, { recursive: true });
  const backup = new URL(
    `grammar-before-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
    backupDir,
  );
  await writeFile(backup, JSON.stringify(rows, null, 2) + "\n");
  let changed = 0;
  for (const row of rows) {
    const authored = content.grammar.find((g) => g.id === row.id);
    const body = {
      ...row.body,
      ...authored,
      vocabularyIds: row.body.vocabularyIds ?? authored.vocabularyIds,
    };
    const search = grammarSearchText(body);
    if (!isDeepStrictEqual(row.body, body) || row.search_text !== search) {
      await client.query(
        "UPDATE grammar SET body=$2,search_text=$3 WHERE id=$1",
        [row.id, JSON.stringify(body), search],
      );
      changed++;
    }
  }
  await client.query(
    "INSERT INTO app_metadata(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",
    ["grammarContentVersion", JSON.stringify(GRAMMAR_CONTENT_VERSION)],
  );
  await client.query("COMMIT");
  console.log(
    JSON.stringify(
      { changed, backup: backup.pathname, levels: content.stats },
      null,
      2,
    ),
  );
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}
