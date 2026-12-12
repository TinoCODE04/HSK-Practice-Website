import { getPool } from "./db";
import { normalizeSearch } from "./progress-core";
import { toSimplified } from "./chinese";
import { syllabusRows, rowSummary, orderedSyllabusRows } from "./grammar-rows";
import type {
  CatalogSummary,
  CharacterEntry,
  Exam,
  Grammar,
  GrammarSummary,
  Idiom,
  IdiomSummary,
  Question,
  QuestionSummary,
  Scope,
  Vocabulary,
  VocabularySummary,
} from "./types";

// Dashboard progress needs stable IDs only, not thousands of definitions.
export async function vocabularyProgressIndex(level: number, scope: Scope) {
  const where = scope === "base" ? "level=$1" : "level<=$1";
  const { rows } = await getPool().query<{ id: string }>(
    `SELECT id FROM vocabulary WHERE ${where} ORDER BY source_number LIMIT 6000`,
    [level],
  );
  return rows;
}

export async function vocabularyIndex(level: number, scope: Scope, q = "") {
  const p = getPool(),
    where = scope === "base" ? "level=$1" : "level<=$1";
  const values: unknown[] = [level];
  let search = "";
  if (q.trim()) {
    values.push(
      `%${toSimplified(normalizeSearch(q)).replace(/[\\%_]/g, "\\$&")}%`,
    );
    search = " AND search_text LIKE $2 ESCAPE '\\'";
  }
  const r = await p.query(
    `SELECT id,source_number AS "sourceNumber",level,word,pinyin,pos,topic,COALESCE(body->>'zh','') AS zh,COALESCE(body->>'en','') AS en,COALESCE(body->>'th','') AS th FROM vocabulary WHERE ${where}${search} ORDER BY source_number LIMIT 6000`,
    values,
  );
  return r.rows as VocabularySummary[];
}
export async function vocabularyDetail(id: string): Promise<Vocabulary | null> {
  const r = await getPool().query("SELECT body FROM vocabulary WHERE id=$1", [
    id,
  ]);
  return r.rows[0]?.body ?? null;
}
export async function grammarList(level: number, q = ""): Promise<Grammar[]> {
  const r = await getPool().query(
    "SELECT body FROM grammar WHERE level=$1 AND ($2='' OR search_text LIKE $3) ORDER BY id",
    [
      level,
      toSimplified(normalizeSearch(q)),
      `%${toSimplified(normalizeSearch(q))}%`,
    ],
  );
  return r.rows.map((r) => r.body);
}
export async function grammarIndex(
  level: number,
  q = "",
): Promise<GrammarSummary[]> {
  const search = toSimplified(normalizeSearch(q)).replace(/[\\%_]/g, "\\$&");
  const { rows } = await getPool().query(
    `SELECT id,level,title,body->>'category' AS category,body->>'pattern' AS pattern,body->'source' AS source,COALESCE(jsonb_array_length(body->'points'),0)::int AS "pointCount",COALESCE((SELECT sum(jsonb_array_length(point->'examples')) FROM jsonb_array_elements(COALESCE(body->'points','[]')) point),0)::int AS "exampleCount",ARRAY(SELECT point->>'title' FROM jsonb_array_elements(COALESCE(body->'points','[]')) point) AS "pointTitles" FROM grammar WHERE level=$1 AND ($2='' OR search_text LIKE $3 ESCAPE '\\') ORDER BY id`,
    [level, search, `%${search}%`],
  );
  return rows;
}
export async function grammarDetail(id: string): Promise<Grammar | null> {
  const { rows } = await getPool().query(
    "SELECT body FROM grammar WHERE id=$1",
    [id],
  );
  return rows[0]?.body ?? null;
}
export async function grammarRowIndex(
  level: number,
  q = "",
): Promise<GrammarSummary[]> {
  const query = toSimplified(normalizeSearch(q));
  return orderedSyllabusRows(await grammarList(level))
    .filter(
      (row) =>
        !query ||
        normalizeSearch(
          [
            row.title,
            row.category,
            ...(row.points ?? []).flatMap((p) => [
              p.sourceForm,
              p.title,
              p.pattern,
              p.zh,
              p.en,
              p.th,
            ]),
          ].join(" "),
        ).includes(query),
    )
    .map(rowSummary);
}
export async function grammarRowDetail(
  id: string,
  pointId = "",
): Promise<Grammar | null> {
  const parentId = id.match(/^g[456]-\d{3}/)?.[0];
  if (!parentId) return null;
  const parent = await grammarDetail(parentId);
  if (!parent) return null;
  const rows = syllabusRows(parent);
  return (
    (id === parentId && pointId
      ? rows.find((r) => r.points?.some((p) => p.id === pointId))
      : undefined) ??
    rows.find((r) => r.id === id) ??
    null
  );
}
async function queryIdiomIndex(
  q: string,
  limit: number,
): Promise<IdiomSummary[]> {
  const search = toSimplified(normalizeSearch(q)).replace(/[\\%_]/g, "\\$&");
  const { rows } = await getPool().query(
    `SELECT id,term,pinyin,category,body->>'definition' AS definition,sort_order AS "order" FROM idioms WHERE ($1='' OR search_text LIKE $2 ESCAPE '\\') ORDER BY sort_order,id LIMIT $3`,
    [search, `%${search}%`, limit],
  );
  return rows;
}
export async function idiomIndex(q = ""): Promise<IdiomSummary[]> {
  return queryIdiomIndex(q, 2000);
}
export async function idiomDetail(id: string): Promise<Idiom | null> {
  const { rows } = await getPool().query(
    "SELECT body FROM idioms WHERE id=$1",
    [id],
  );
  return rows[0]?.body ?? null;
}
export async function characterList(
  level: number,
  scope: Scope,
  kind: string,
): Promise<CharacterEntry[]> {
  const r = await getPool().query(
    `SELECT body FROM characters WHERE ${scope === "base" ? "level=$1" : "level<=$1"} AND kind=$2 ORDER BY level,id`,
    [level, kind],
  );
  return r.rows.map((r) => r.body);
}
export async function examDetail(level: number): Promise<Exam | null> {
  const r = await getPool().query("SELECT body FROM exams WHERE level=$1", [
    level,
  ]);
  return r.rows[0]?.body ?? null;
}
export async function questionList(
  level: number,
  type = "",
): Promise<Question[]> {
  const r = await getPool().query(
    "SELECT body FROM questions WHERE level=$1 AND ($2='' OR type=$2) ORDER BY id",
    [level, type],
  );
  return r.rows.map((r) => r.body);
}
export async function questionIndex(
  level: number,
  ids?: string[],
): Promise<QuestionSummary[]> {
  const result = await getPool().query(
    "SELECT id, level, type, body->>'sourceKind' AS source_kind, COALESCE(body->'relatedIds','[]'::jsonb) AS related_ids, body->>'skill' AS skill FROM questions WHERE ($2::text[] IS NULL AND level=$1) OR id=ANY($2::text[]) ORDER BY id",
    [level, ids?.slice(0, 2000) ?? null],
  );
  return result.rows.map((row) => ({
    id: row.id,
    level: row.level,
    type: row.type,
    sourceKind: row.source_kind,
    relatedIds: row.related_ids,
    ...(row.skill ? { skill: row.skill } : {}),
  }));
}
export async function questionsByIds(ids: string[]): Promise<Question[]> {
  if (!ids.length) return [];
  const r = await getPool().query(
    "SELECT body FROM questions WHERE id=ANY($1::text[])",
    [ids.slice(0, 2000)],
  );
  return r.rows.map((r) => r.body);
}
export async function globalSearch(query: string) {
  if (!query.trim()) return { vocabulary: [], grammar: [], idioms: [] };
  const search = `%${toSimplified(normalizeSearch(query)).replace(/[\\%_]/g, "\\$&")}%`;
  const [v, g, i] = await Promise.all([
    getPool().query(
      "SELECT id,level,word,pinyin,COALESCE(body->>'en','') AS en,COALESCE(body->>'th','') AS th FROM vocabulary WHERE search_text LIKE $1 ESCAPE '\\' ORDER BY (word=$2) DESC,source_number LIMIT 80",
      [search, toSimplified(query.trim())],
    ),
    Promise.all([4, 5, 6].map((level) => grammarRowIndex(level, query))).then(
      (rows) => rows.flat().slice(0, 40),
    ),
    queryIdiomIndex(query, 40),
  ]);
  return { vocabulary: v.rows, grammar: g, idioms: i };
}
export async function relatedContent(ids: string[]) {
  const selected = ids.slice(0, 60);
  const [v, g] = await Promise.all([
    getPool().query(
      "SELECT id,word,pinyin,level FROM vocabulary WHERE id=ANY($1::text[]) ORDER BY source_number",
      [selected],
    ),
    getPool().query(
      "SELECT id,title,level FROM grammar WHERE id=ANY($1::text[]) ORDER BY level,id",
      [selected],
    ),
  ]);
  return { vocabulary: v.rows, grammar: g.rows };
}
export async function getSummary(): Promise<CatalogSummary> {
  const p = getPool();
  const examples =
    "(SELECT count(*) FROM jsonb_array_elements(COALESCE(body->'examples','[]')) AS ex WHERE COALESCE(ex->>'zh','')<>'' AND COALESCE(ex->>'en','')<>'' AND COALESCE(ex->>'th','')<>'')>=3";
  const [v, g, c, q, s] = await Promise.all([
    p.query(
      `SELECT level,count(*)::int AS count,count(*) FILTER (WHERE COALESCE(body->>'zh','')<>'')::int AS zh,count(*) FILTER (WHERE COALESCE(body->>'en','')<>'')::int AS en,count(*) FILTER (WHERE COALESCE(body->>'th','')<>'')::int AS th,count(*) FILTER(WHERE ${examples})::int AS "withExamples",count(*) FILTER(WHERE COALESCE(body->>'zh','')<>'' AND COALESCE(body->>'en','')<>'' AND COALESCE(body->>'th','')<>'' AND ${examples})::int AS complete FROM vocabulary GROUP BY level ORDER BY level`,
    ),
    p.query(
      `SELECT level,count(*)::int AS count,count(*) FILTER(WHERE COALESCE(body->>'zh','')<>'' AND COALESCE(body->>'en','')<>'' AND COALESCE(body->>'th','')<>'' AND ${examples})::int AS complete FROM grammar GROUP BY level ORDER BY level`,
    ),
    p.query(
      "SELECT level,kind,count(*)::int AS count FROM characters GROUP BY level,kind ORDER BY level,kind",
    ),
    p.query(
      "SELECT level,count(*)::int AS count FROM questions GROUP BY level ORDER BY level",
    ),
    p.query("SELECT body FROM catalog_sources ORDER BY id"),
  ]);
  return {
    vocabulary: v.rows,
    grammar: g.rows,
    characters: c.rows,
    questions: q.rows,
    sources: s.rows.map((r) => r.body),
    catalogVersion: "hsk2026-pdf-1",
  };
}
