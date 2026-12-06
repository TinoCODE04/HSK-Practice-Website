import { readFile } from "node:fs/promises";
import pg from "pg";
import {
  simplifyLearningContent,
  CHINESE_NORMALIZATION,
} from "../lib/chinese.ts";
import { linkKnowledge } from "./content-links.mjs";
import { loadExamContent } from "./exam-data.mjs";
import { loadPracticeContent } from "./practice-data.mjs";
import { loadIdioms, loadIdiomSources, upsertIdioms } from "./idiom-data.mjs";
import {
  loadGrammarContent,
  grammarSearchText,
  GRAMMAR_CONTENT_VERSION,
} from "./grammar-data.mjs";
const read = async (name, optional = false) => {
  try {
    return JSON.parse(
      await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"),
    );
  } catch (e) {
    if (optional && e.code === "ENOENT") return {};
    throw e;
  }
};
const normalize = (s) =>
  String(s ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const raw = await read("vocabulary"),
  enrichment = await read("enrichment", true);
const vocab = raw.map((v) =>
  simplifyLearningContent({
    ...v,
    ...(enrichment[v.id] ?? {}),
    id: v.id,
    level: v.level,
    sourceNumber: v.sourceNumber,
    source: v.source,
  }),
);
if (vocab.length !== 5400 || new Set(vocab.map((v) => v.id)).size !== 5400)
  throw new Error("Catalog must contain exactly 5400 distinct source entries.");
const { grammar } = await loadGrammarContent();
const characters = (await read("characters")).map(simplifyLearningContent),
  exams = (await loadExamContent()).map(simplifyLearningContent),
  questions = (await loadPracticeContent()).map(simplifyLearningContent);
linkKnowledge(vocab, grammar);
let sources = await read("sources");
if (!Array.isArray(sources))
  sources =
    sources.sources ??
    Object.entries(sources)
      .filter(([k, v]) => v && typeof v === "object")
      .map(([id, v]) => ({ id, ...v }));
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  await client.query("BEGIN");
  for (const v of vocab) {
    const search = normalize(
      [
        v.word,
        v.pinyin,
        normalize(v.pinyin).replace(/[\s’']/g, ""),
        v.zh,
        v.en,
        v.th,
        v.pos,
        v.topic,
        ...(v.collocations ?? []),
      ].join(" "),
    );
    await client.query(
      "INSERT INTO vocabulary(id,source_number,level,word,pinyin,pos,topic,search_text,body) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO UPDATE SET source_number=EXCLUDED.source_number,level=EXCLUDED.level,word=EXCLUDED.word,pinyin=EXCLUDED.pinyin,pos=EXCLUDED.pos,topic=EXCLUDED.topic,search_text=EXCLUDED.search_text,body=EXCLUDED.body",
      [
        v.id,
        v.sourceNumber,
        v.level,
        v.word,
        v.pinyin,
        v.pos ?? "",
        v.topic ?? "",
        search,
        JSON.stringify(v),
      ],
    );
  }
  for (const g of grammar)
    await client.query(
      "INSERT INTO grammar(id,level,title,search_text,body) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO UPDATE SET level=EXCLUDED.level,title=EXCLUDED.title,search_text=EXCLUDED.search_text,body=EXCLUDED.body",
      [g.id, g.level, g.title, grammarSearchText(g), JSON.stringify(g)],
    );
  for (const c of characters)
    await client.query(
      "INSERT INTO characters(id,level,kind,character,body) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO UPDATE SET level=EXCLUDED.level,kind=EXCLUDED.kind,character=EXCLUDED.character,body=EXCLUDED.body",
      [c.id, c.level, c.kind, c.char, JSON.stringify(c)],
    );
  for (const e of exams)
    await client.query(
      "INSERT INTO exams(level,body) VALUES($1,$2) ON CONFLICT(level) DO UPDATE SET body=EXCLUDED.body",
      [e.level, JSON.stringify(e)],
    );
  for (const q of questions)
    await client.query(
      "INSERT INTO questions(id,level,type,body) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET level=EXCLUDED.level,type=EXCLUDED.type,body=EXCLUDED.body",
      [q.id, q.level, q.type, JSON.stringify(q)],
    );
  for (const [i, s] of sources.entries())
    await client.query(
      "INSERT INTO catalog_sources(id,body) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET body=EXCLUDED.body",
      [s.id ?? `source-${i}`, JSON.stringify(s)],
    );
  await upsertIdioms(client, await loadIdioms(), await loadIdiomSources());
  await client.query(
    "INSERT INTO app_metadata(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",
    ["catalogVersion", JSON.stringify("hsk2026-pdf-1")],
  );
  await client.query(
    "INSERT INTO app_metadata(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",
    ["chineseScript", JSON.stringify(CHINESE_NORMALIZATION)],
  );
  await client.query(
    "INSERT INTO app_metadata(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",
    ["grammarContentVersion", JSON.stringify(GRAMMAR_CONTENT_VERSION)],
  );
  await client.query("COMMIT");
  console.log(
    JSON.stringify(
      {
        vocabulary: vocab.length,
        grammar: grammar.length,
        characters: characters.length,
        exams: exams.length,
        questions: questions.length,
      },
      null,
      2,
    ),
  );
} catch (e) {
  await client.query("ROLLBACK").catch(() => {});
  throw e;
} finally {
  await client.end();
}
