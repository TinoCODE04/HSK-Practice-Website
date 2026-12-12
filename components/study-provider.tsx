"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { emptyProgress, EMPTY_RECORD, mergeBackup } from "@/lib/progress-core";
import {
  loadAccountProgress,
  updateAccountProgress,
} from "@/lib/cloud-progress";
import { commitPractice } from "@/lib/practice-core";
import {
  clearNoteDrafts,
  pendingNoteDrafts,
  acknowledgeNoteDraft,
} from "@/lib/note-drafts";
import { canSaveText } from "@/lib/account-policy";
import type {
  Attempt,
  Draft,
  LocalRecord,
  ProgressDocument,
  Settings,
  StudySession,
  PracticeSession,
} from "@/lib/types";
type ContextValue = {
  userId: string;
  document: ProgressDocument;
  ready: boolean;
  saving: boolean;
  error: string;
  clearError: () => void;
  registerEditor: (
    flush: () => Promise<boolean>,
    options?: { kind: "study-time" },
  ) => () => void;
  flushEditors: (options?: { skipStudyTime?: boolean }) => Promise<boolean>;
  retry: () => void;
  updateRecord: (
    id: string,
    patch: Partial<LocalRecord>,
    level?: number,
    expectedNote?: string,
  ) => Promise<boolean>;
  updateSettings: (patch: Partial<Settings>) => Promise<boolean>;
  addAttempt: (attempt: Attempt) => Promise<boolean>;
  resolveMistake: (id: string, resolved: boolean) => Promise<boolean>;
  saveDraft: (
    id: string,
    draft: Draft,
    expectedText?: string,
  ) => Promise<boolean>;
  saveSession: (id: string, session: StudySession) => Promise<boolean>;
  unsavedDraft: (id: string) => { draft: Draft; base: string } | undefined;
  savePractice: (
    session: PracticeSession,
    attempt?: Attempt,
  ) => Promise<boolean>;
  importDocument: (
    incoming: ProgressDocument,
    mode: "merge" | "replace",
  ) => Promise<boolean>;
  reset: () => Promise<boolean>;
};
const StudyContext = createContext<ContextValue | null>(null);
export function StudyProvider({
  children,
  userId,
}: {
  children: React.ReactNode;
  userId: string;
}) {
  const [document, setDocument] = useState(emptyProgress),
    [ready, setReady] = useState(false),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(document);
  latest.current = document;
  const pending = useRef(0);
  const loadGeneration = useRef(0);
  const editors = useRef(
    new Map<() => Promise<boolean>, "study-time" | "content">(),
  );
  const registerEditor = useCallback(
    (flush: () => Promise<boolean>, options?: { kind: "study-time" }) => {
      editors.current.set(flush, options?.kind ?? "content");
      return () => {
        editors.current.delete(flush);
      };
    },
    [],
  );
  const ownNotes = useRef(new Map<string, string>());
  const ownDrafts = useRef(new Map<string, string>());
  const pendingDrafts = useRef(
    new Map<string, { draft: Draft; base: string }>(),
  );
  const unsavedDraft = useCallback(
    (id: string) => pendingDrafts.current.get(id),
    [],
  );
  useEffect(() => () => clearNoteDrafts(), []);
  const retry = useCallback(() => {
    if (pending.current) return;
    const generation = ++loadGeneration.current;
    // Keep already mounted editors alive during recovery. Their dirty text may
    // be newer than the last successful account snapshot.
    setError("");
    loadAccountProgress(userId)
      .then((d) => {
        if (generation !== loadGeneration.current || pending.current) return;
        setDocument(d.document);
        setReady(true);
      })
      .catch((e) => {
        if (generation === loadGeneration.current)
          setError(e instanceof Error ? e.message : "无法读取账号记录。");
      });
  }, [userId]);
  useEffect(() => {
    retry();
  }, [retry]);
  useEffect(() => {
    const refresh = () => {
      if (!pending.current && window.document.visibilityState === "visible")
        retry();
    };
    window.addEventListener("focus", refresh);
    window.document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.document.removeEventListener("visibilitychange", refresh);
    };
  }, [retry]);
  const commit = useCallback(
    (mutate: (p: ProgressDocument) => ProgressDocument): Promise<boolean> => {
      setSaving(true);
      pending.current++;
      loadGeneration.current++;
      const task = queue.current
        .then(() => updateAccountProgress(userId, mutate))
        .then((d) => {
          setDocument(d);
          setError("");
          return true;
        })
        .catch((e) => {
          setError(e instanceof Error ? e.message : "保存失败，请重试。");
          return false;
        })
        .finally(() => {
          pending.current--;
          setSaving(pending.current > 0);
        });
      queue.current = task;
      return task;
    },
    [userId],
  );
  const updateRecord = useCallback(
    (
      id: string,
      patch: Partial<LocalRecord>,
      level = 5,
      expectedNote?: string,
    ) => {
      const previousNote =
        expectedNote ?? latest.current.records[id]?.note ?? "";
      return commit((p) => {
        if (
          patch.note !== undefined &&
          !canSaveText(
            p.records[id]?.note ?? "",
            previousNote,
            patch.note,
            ownNotes.current.get(id),
          )
        )
          throw new Error(
            "这条笔记已在其他设备更新。请先复制当前输入，再重新读取账号记录后合并。",
          );
        const old = p.records[id] ?? EMPTY_RECORD,
          at = new Date().toISOString();
        const activity =
          patch.mastery && patch.mastery !== old.mastery
            ? [
                {
                  id: crypto.randomUUID(),
                  at,
                  kind: "mastery",
                  contentId: id,
                  level,
                },
              ]
            : [];
        return {
          ...p,
          records: { ...p.records, [id]: { ...old, ...patch, updatedAt: at } },
          activities: [...p.activities, ...activity],
        };
      }).then((ok) => {
        if (ok && patch.note !== undefined)
          ownNotes.current.set(id, patch.note);
        return ok;
      });
    },
    [commit],
  );
  const updateSettings = useCallback(
    (patch: Partial<Settings>) =>
      commit((p) => ({ ...p, settings: { ...p.settings, ...patch } })),
    [commit],
  );
  const addAttempt = useCallback(
    (attempt: Attempt) =>
      commit((p) => ({ ...p, attempts: [...p.attempts, attempt] })),
    [commit],
  );
  const resolveMistake = useCallback(
    (id: string, resolved: boolean) =>
      commit((p) => ({
        ...p,
        attempts: p.attempts.map((a) =>
          a.questionId === id && !a.correct ? { ...a, resolved } : a,
        ),
      })),
    [commit],
  );
  const saveDraft = useCallback(
    (id: string, draft: Draft, expectedText?: string) => {
      const previous = expectedText ?? latest.current.drafts[id]?.text ?? "";
      pendingDrafts.current.set(id, { draft, base: previous });
      return commit((p) => {
        if (
          !canSaveText(
            p.drafts[id]?.text ?? "",
            previous,
            draft.text,
            ownDrafts.current.get(id),
          )
        )
          throw new Error(
            "作文已在其他设备更新。请先复制当前草稿，再重新读取并合并。",
          );
        return { ...p, drafts: { ...p.drafts, [id]: draft } };
      }).then((ok) => {
        if (ok) {
          ownDrafts.current.set(id, draft.text);
          if (
            pendingDrafts.current.get(id)?.draft.updatedAt === draft.updatedAt
          )
            pendingDrafts.current.delete(id);
        }
        return ok;
      });
    },
    [commit],
  );
  const flushEditors = useCallback(
    async (options?: { skipStudyTime?: boolean }) => {
      for (const [flush, kind] of editors.current) {
        if (options?.skipStudyTime && kind === "study-time") continue;
        if (!(await flush())) return false;
      }
      for (const draft of pendingNoteDrafts(userId)) {
        if (
          !(await updateRecord(
            draft.id,
            { note: draft.text },
            undefined,
            draft.base,
          ))
        )
          return false;
        acknowledgeNoteDraft(draft.key, draft.text);
      }
      for (const [id, pending] of pendingDrafts.current) {
        if (!(await saveDraft(id, pending.draft, pending.base))) return false;
      }
      const saved = await queue.current;
      return (
        saved !== false &&
        pendingNoteDrafts(userId).length === 0 &&
        pendingDrafts.current.size === 0
      );
    },
    [updateRecord, saveDraft, userId],
  );
  const saveSession = useCallback(
    (id: string, session: StudySession) =>
      commit((p) => ({ ...p, sessions: { ...p.sessions, [id]: session } })),
    [commit],
  );
  const importDocument = useCallback(
    (incoming: ProgressDocument, mode: "merge" | "replace") =>
      commit((p) => mergeBackup(p, incoming, mode)),
    [commit],
  );
  const savePractice = useCallback(
    (session: PracticeSession, attempt?: Attempt) =>
      commit((p) => commitPractice(p, session, attempt)),
    [commit],
  );
  const reset = useCallback(
    () =>
      commit(() => emptyProgress()).then((ok) => {
        if (ok) {
          clearNoteDrafts();
          pendingDrafts.current.clear();
          ownNotes.current.clear();
          ownDrafts.current.clear();
        }
        return ok;
      }),
    [commit],
  );
  const value = useMemo(
    () => ({
      userId,
      registerEditor,
      flushEditors,
      document,
      ready,
      saving,
      error,
      clearError: () => setError(""),
      retry,
      updateRecord,
      updateSettings,
      addAttempt,
      resolveMistake,
      saveDraft,
      unsavedDraft,
      saveSession,
      savePractice,
      importDocument,
      reset,
    }),
    [
      userId,
      registerEditor,
      flushEditors,
      document,
      ready,
      saving,
      error,
      retry,
      updateRecord,
      updateSettings,
      addAttempt,
      resolveMistake,
      saveDraft,
      unsavedDraft,
      saveSession,
      savePractice,
      importDocument,
      reset,
    ],
  );
  return (
    <StudyContext.Provider value={value}>{children}</StudyContext.Provider>
  );
}
export function useStudy() {
  const c = useContext(StudyContext);
  if (!c) throw new Error("StudyProvider missing");
  return c;
}
