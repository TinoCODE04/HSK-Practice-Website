import type { LocalRecord, Mastery, ProgressDocument, Scope } from "./types";
import { mergePracticeSession, validPracticeSession } from "./practice-core";

export const MASTERY_LABELS: Record<Mastery, string> = {
  learning: "学习中",
  mastered: "已掌握",
};
export const EMPTY_RECORD: LocalRecord = {
  mastery: "learning",
  favorite: false,
  note: "",
  updatedAt: "",
};
export function emptyProgress(): ProgressDocument {
  return {
    schemaVersion: 1,
    catalogVersion: "hsk2026-pdf-1",
    exportedAt: new Date().toISOString(),
    records: {},
    attempts: [],
    drafts: {},
    sessions: {},
    activities: [],
    practiceSessions: {},
    settings: {
      level: 5,
      scope: "base",
      pinyin: true,
      en: true,
      th: true,
      dailyGoal: 0,
    },
  };
}
export function inScope(
  itemLevel: number,
  level: number,
  scope: Scope,
): boolean {
  return scope === "base"
    ? itemLevel === level
    : itemLevel >= 1 && itemLevel <= level;
}
export function normalizeSearch(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
export function masteryCounts(
  items: { id: string }[],
  records: Record<string, LocalRecord>,
) {
  const result = {
    learning: 0,
    mastered: 0,
    total: items.length,
  };
  for (const item of items) result[records[item.id]?.mastery ?? "learning"]++;
  return result;
}
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function safeMap(value: unknown): value is Record<string, unknown> {
  return (
    object(value) &&
    Object.keys(value).every(
      (k) =>
        k.length > 0 &&
        k.length <= 200 &&
        !["__proto__", "prototype", "constructor"].includes(k),
    )
  );
}
function fail(message: string): never {
  throw new Error(message);
}
export function validateBackup(value: unknown): ProgressDocument {
  if (!object(value) || value.schemaVersion !== 1)
    fail("备份版本或格式不受支持，请选择本网站导出的 JSON 文件。");
  if (
    typeof value.catalogVersion !== "string" ||
    typeof value.exportedAt !== "string" ||
    !Number.isFinite(Date.parse(value.exportedAt)) ||
    !safeMap(value.records) ||
    !safeMap(value.drafts) ||
    !safeMap(value.sessions) ||
    !object(value.settings) ||
    !Array.isArray(value.attempts) ||
    !Array.isArray(value.activities)
  )
    fail("备份格式不完整，现有学习记录没有改变。");
  for (const row of Object.values(value.records)) {
    if (
      !object(row) ||
      !(
        typeof row.mastery === "string" &&
        ["new", "learning", "familiar", "mastered"].includes(row.mastery)
      ) ||
      typeof row.favorite !== "boolean" ||
      typeof row.note !== "string" ||
      row.note.length > 50000 ||
      typeof row.updatedAt !== "string"
    )
      fail("备份中的学习记录或状态格式不正确。");
  }
  for (const row of Object.values(value.drafts)) {
    if (
      !object(row) ||
      typeof row.text !== "string" ||
      row.text.length > 200000 ||
      typeof row.taskId !== "string" ||
      typeof row.updatedAt !== "string" ||
      typeof row.level !== "number" ||
      typeof row.elapsed !== "number" ||
      row.elapsed < 0
    )
      fail("备份中的作文草稿格式不正确。");
  }
  for (const row of Object.values(value.sessions)) {
    if (
      !object(row) ||
      !Array.isArray(row.ids) ||
      !row.ids.every((id) => typeof id === "string") ||
      !Number.isInteger(row.index) ||
      Number(row.index) < 0 ||
      Number(row.index) > row.ids.length ||
      typeof row.mode !== "string" ||
      typeof row.level !== "number" ||
      typeof row.updatedAt !== "string"
    )
      fail("备份中的学习组格式不正确。");
  }
  for (const row of value.attempts) {
    if (
      !object(row) ||
      typeof row.id !== "string" ||
      typeof row.questionId !== "string" ||
      typeof row.correct !== "boolean" ||
      typeof row.level !== "number" ||
      typeof row.type !== "string" ||
      typeof row.at !== "string" ||
      !(
        (typeof row.answer === "number" && Number.isFinite(row.answer)) ||
        (Array.isArray(row.answer) &&
          row.answer.every((n) => typeof n === "number" && Number.isFinite(n)))
      )
    )
      fail("备份中的答题记录格式不正确。");
  }
  for (const row of value.activities)
    if (
      !object(row) ||
      typeof row.id !== "string" ||
      typeof row.at !== "string" ||
      typeof row.kind !== "string" ||
      typeof row.contentId !== "string" ||
      typeof row.level !== "number"
    )
      fail("备份中的学习日志格式不正确。");
  const s = value.settings;
  if (
    typeof s.level !== "number" ||
    ![4, 5, 6].includes(s.level) ||
    !["base", "cumulative"].includes(String(s.scope)) ||
    typeof s.pinyin !== "boolean" ||
    typeof s.en !== "boolean" ||
    typeof s.th !== "boolean" ||
    typeof s.dailyGoal !== "number" ||
    !Number.isFinite(s.dailyGoal) ||
    s.dailyGoal < 0 ||
    s.dailyGoal > 500
  )
    fail("备份中的学习设置格式不正确。");
  const normalized = structuredClone(value) as unknown as ProgressDocument;
  if (
    value.practiceSessions !== undefined &&
    (!object(value.practiceSessions) ||
      !Object.entries(value.practiceSessions).every(
        ([id, session]) => validPracticeSession(session) && session.id === id,
      ))
  )
    fail("备份中的练习进度格式不正确。");
  normalized.practiceSessions ??= {};
  // Keep only the current record fields. Retired flags from older browser
  // documents/backups must not reappear in memory, exports or later writes.
  normalized.records = Object.fromEntries(
    Object.entries(normalized.records).map(([id, row]) => [
      id,
      {
        mastery: row.mastery === "mastered" ? "mastered" : "learning",
        favorite: row.favorite,
        note: row.note,
        updatedAt: row.updatedAt,
      },
    ]),
  );
  normalized.sessions = Object.fromEntries(
    Object.entries(normalized.sessions).filter(
      ([, session]) => session.mode === "vocabulary",
    ),
  );
  return normalized;
}
export function mergeBackup(
  current: ProgressDocument,
  incoming: ProgressDocument,
  mode: "merge" | "replace",
): ProgressDocument {
  const valid = validateBackup(incoming);
  if (mode === "replace") return valid;
  const out = validateBackup(current);
  for (const [id, row] of Object.entries(valid.records)) {
    const old = out.records[id];
    if (!old || row.updatedAt >= old.updatedAt)
      out.records[id] = { ...row, note: row.note || old?.note || "" };
  }
  for (const [id, row] of Object.entries(valid.drafts)) {
    const old = out.drafts[id];
    if (!old || row.updatedAt >= old.updatedAt)
      out.drafts[id] = row.text || !old?.text ? row : old;
  }
  for (const [id, row] of Object.entries(valid.sessions))
    if (!out.sessions[id] || row.updatedAt >= out.sessions[id].updatedAt)
      out.sessions[id] = row;
  for (const [id, row] of Object.entries(valid.practiceSessions ?? {}))
    out.practiceSessions![id] = mergePracticeSession(
      out.practiceSessions![id],
      row,
      [...out.attempts, ...valid.attempts],
    );
  const attempts = new Map(out.attempts.map((row) => [row.id, row]));
  for (const row of valid.attempts)
    if (!attempts.has(row.id)) attempts.set(row.id, row);
  out.attempts = Array.from(attempts.values()).sort((a, b) =>
    a.at.localeCompare(b.at),
  );
  const activities = new Map(out.activities.map((row) => [row.id, row]));
  for (const row of valid.activities)
    if (!activities.has(row.id)) activities.set(row.id, row);
  out.activities = Array.from(activities.values()).sort((a, b) =>
    a.at.localeCompare(b.at),
  );
  out.exportedAt = new Date().toISOString();
  return out;
}
export function characterCount(text: string): number {
  return Array.from(text.replace(/[\s\p{P}\p{S}]/gu, "")).length;
}
export function shuffled<T>(rows: T[]): T[] {
  const out = [...rows];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
