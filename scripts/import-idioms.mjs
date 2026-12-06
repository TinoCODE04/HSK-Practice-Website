import pg from "pg";
import { mkdir, writeFile } from "node:fs/promises";
import {
  loadIdioms,
  loadIdiomSources,
  upsertIdioms,
  IDIOM_VERSION,
} from "./idiom-data.mjs";
const [rows, sources] = await Promise.all([loadIdioms(), loadIdiomSources()]);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  const previous = await client.query("SELECT id,body FROM idioms ORDER BY id");
  const dir = new URL("../../tmp/idioms-module-qa/", import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL(`before-${Date.now()}.json`, dir),
    JSON.stringify(previous.rows),
  );
  await client.query("BEGIN");
  await upsertIdioms(client, rows, sources);
  await client.query("COMMIT");
  console.log(
    JSON.stringify({
      version: IDIOM_VERSION,
      total: rows.length,
      examples: rows.reduce((n, r) => n + r.examples.length, 0),
      syllabusMatched: rows.filter((r) => r.vocabularyIds.length).length,
      officialSampleAppearances: rows.filter((r) =>
        r.sources.some((s) => s.relation === "sample-option"),
      ).length,
    }),
  );
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}
