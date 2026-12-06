import type {
  Attempt,
  PracticeSession,
  ProgressDocument,
  QuestionSummary,
} from "./types";

export const PRACTICE_DOMAINS = [
  { id: "all", label: "全部练习", description: "组合练习词汇、语法和阅读" },
  {
    id: "vocabulary",
    label: "词汇应用",
    description: "词义、语境填空与常见搭配",
  },
  { id: "grammar", label: "语法表达", description: "句式、表达判断与句子排序" },
  { id: "reading", label: "阅读理解", description: "短文、选句填空与段落排序" },
] as const;
export function practiceDomain(type: string) {
  if (["vocabulary", "cloze", "collocation"].includes(type))
    return "vocabulary";
  if (["grammar", "grammar_judgment", "sentence_ordering"].includes(type))
    return "grammar";
  if (["reading", "reading_cloze", "sentence_cloze", "ordering"].includes(type))
    return "reading";
  return "transcript";
}
export type PracticeFilters = {
  domain?: string;
  type?: string;
  status?: string;
  source?: string;
  knowledge?: string;
};
export function filterPractice(
  rows: QuestionSummary[],
  progress: ProgressDocument,
  filters: PracticeFilters,
) {
  const latest = new Map<string, Attempt>();
  for (const a of progress.attempts) {
    const previous = latest.get(a.questionId);
    if (!previous || a.at >= previous.at) latest.set(a.questionId, a);
  }
  return rows.filter((q) => {
    const a = latest.get(q.id);
    return (
      (!filters.domain ||
        filters.domain === "all" ||
        practiceDomain(q.type) === filters.domain) &&
      (!filters.type || filters.type === "all" || q.type === filters.type) &&
      (!filters.source ||
        filters.source === "all" ||
        q.sourceKind === filters.source) &&
      (!filters.knowledge || q.relatedIds.includes(filters.knowledge)) &&
      (!filters.status ||
        filters.status === "all" ||
        (filters.status === "unseen" && !a) ||
        (filters.status === "favorite" && progress.records[q.id]?.favorite) ||
        (filters.status === "mistakes" && a && !a.correct && !a.resolved))
    );
  });
}
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
export function validPracticeSession(v: unknown): v is PracticeSession {
  if (
    !object(v) ||
    typeof v.id !== "string" ||
    !v.id.startsWith("practice-") ||
    typeof v.level !== "number" ||
    ![4, 5, 6].includes(v.level) ||
    !Array.isArray(v.questionIds) ||
    v.questionIds.length < 1 ||
    v.questionIds.length > 100 ||
    !v.questionIds.every((id) => typeof id === "string" && id.length > 0) ||
    new Set(v.questionIds).size !== v.questionIds.length ||
    !Number.isInteger(v.index) ||
    Number(v.index) < 0 ||
    Number(v.index) >= v.questionIds.length ||
    !object(v.answers) ||
    !object(v.attemptIds) ||
    typeof v.timed !== "boolean" ||
    typeof v.completed !== "boolean" ||
    typeof v.elapsed !== "number" ||
    !Number.isFinite(v.elapsed) ||
    v.elapsed < 0 ||
    typeof v.createdAt !== "string" ||
    !Number.isFinite(Date.parse(v.createdAt)) ||
    typeof v.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(v.updatedAt))
  )
    return false;
  const ids = new Set(v.questionIds);
  if (
    !Object.entries(v.answers).every(
      ([id, a]) =>
        ids.has(id) &&
        ((Number.isInteger(a) && Number(a) >= 0 && Number(a) < 26) ||
          (Array.isArray(a) &&
            a.length <= 26 &&
            new Set(a).size === a.length &&
            a.every((n) => Number.isInteger(n) && n >= 0 && n < 26))),
    )
  )
    return false;
  const answers = v.answers;
  if (
    v.answerAt !== undefined &&
    (!object(v.answerAt) ||
      !Object.entries(v.answerAt).every(
        ([id, at]) =>
          ids.has(id) &&
          id in answers &&
          typeof at === "string" &&
          Number.isFinite(Date.parse(at)),
      ))
  )
    return false;
  if (
    v.positionAt !== undefined &&
    (typeof v.positionAt !== "string" ||
      !Number.isFinite(Date.parse(v.positionAt)))
  )
    return false;
  if (
    !Object.entries(v.attemptIds).every(
      ([id, a]) => ids.has(id) && id in answers && typeof a === "string" && !!a,
    )
  )
    return false;
  return (
    !v.completed || Object.keys(v.attemptIds).length === v.questionIds.length
  );
}
/** Merge fields by user-edit time, not checkpoint time. Submitted answers are
 * immutable facts backed by their attempts, even when a stale tab writes later. */
export function mergePracticeSession(
  saved: PracticeSession | undefined,
  incoming: PracticeSession,
  attempts: Attempt[],
): PracticeSession {
  if (!saved) return incoming;
  if (
    saved.id !== incoming.id ||
    saved.level !== incoming.level ||
    saved.questionIds.join("\n") !== incoming.questionIds.join("\n")
  )
    throw new Error("同一练习的题序不一致，原进度已保留，请重新打开练习。");
  const answers = { ...saved.answers },
    answerAt = { ...saved.answerAt };
  for (const [id, answer] of Object.entries(incoming.answers)) {
    const nextTime = incoming.answerAt?.[id] ?? incoming.createdAt;
    const oldTime = saved.answerAt?.[id] ?? saved.createdAt;
    if (!(id in answers) || Date.parse(nextTime) > Date.parse(oldTime)) {
      answers[id] = answer;
      answerAt[id] = nextTime;
    }
  }
  const attemptIds = { ...incoming.attemptIds, ...saved.attemptIds };
  const byId = new Map<string, Attempt>();
  for (const a of attempts) if (!byId.has(a.id)) byId.set(a.id, a);
  for (const [id, attemptId] of Object.entries(attemptIds)) {
    const actual = byId.get(attemptId);
    if (actual?.questionId === id) {
      answers[id] = Array.isArray(actual.answer)
        ? [...actual.answer]
        : actual.answer;
      answerAt[id] = actual.at;
    }
  }
  const newerPosition =
    Date.parse(incoming.positionAt ?? incoming.createdAt) >
    Date.parse(saved.positionAt ?? saved.createdAt);
  return {
    ...saved,
    answers,
    answerAt,
    attemptIds,
    index: newerPosition ? incoming.index : saved.index,
    positionAt: newerPosition ? incoming.positionAt : saved.positionAt,
    completed: saved.completed || incoming.completed,
    elapsed: Math.max(saved.elapsed, incoming.elapsed),
    updatedAt:
      Date.parse(incoming.updatedAt) > Date.parse(saved.updatedAt)
        ? incoming.updatedAt
        : saved.updatedAt,
  };
}
export function commitPractice(
  progress: ProgressDocument,
  session: PracticeSession,
  attempt?: Attempt,
): ProgressDocument {
  if (!validPracticeSession(session))
    throw new Error("练习进度格式不正确，尚未覆盖原记录。");
  if (
    attempt &&
    (session.attemptIds[attempt.questionId] !== attempt.id ||
      !session.questionIds.includes(attempt.questionId))
  )
    throw new Error("作答记录与当前练习不一致。");
  const attempts =
    attempt && !progress.attempts.some((a) => a.id === attempt.id)
      ? [...progress.attempts, attempt]
      : progress.attempts;
  const merged = mergePracticeSession(
    progress.practiceSessions?.[session.id],
    session,
    attempts,
  );
  return {
    ...progress,
    practiceSessions: { ...progress.practiceSessions, [session.id]: merged },
    attempts,
  };
}
