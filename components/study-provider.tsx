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
import { loadProgress, updateProgress } from "@/lib/local-store";
import { commitPractice } from "@/lib/practice-core";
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
  document: ProgressDocument;
  ready: boolean;
  saving: boolean;
  error: string;
  clearError: () => void;
  retry: () => void;
  updateRecord: (
    id: string,
    patch: Partial<LocalRecord>,
    level?: number,
  ) => Promise<boolean>;
  updateSettings: (patch: Partial<Settings>) => Promise<boolean>;
  addAttempt: (attempt: Attempt) => Promise<boolean>;
  resolveMistake: (id: string, resolved: boolean) => Promise<boolean>;
  saveDraft: (id: string, draft: Draft) => Promise<boolean>;
  saveSession: (id: string, session: StudySession) => Promise<boolean>;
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
export function StudyProvider({ children }: { children: React.ReactNode }) {
  const [document, setDocument] = useState(emptyProgress),
    [ready, setReady] = useState(false),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const retry = useCallback(() => {
    // Keep already mounted editors alive during recovery. Their dirty text may
    // be newer than the last successful IndexedDB snapshot.
    setError("");
    loadProgress()
      .then((d) => {
        setDocument(d);
        setReady(true);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "无法读取本地记录。"),
      );
  }, []);
  useEffect(() => {
    retry();
  }, [retry]);
  const commit = useCallback(
    (mutate: (p: ProgressDocument) => ProgressDocument): Promise<boolean> => {
      setSaving(true);
      const task = queue.current
        .then(() => updateProgress(mutate))
        .then((d) => {
          setDocument(d);
          setError("");
          return true;
        })
        .catch((e) => {
          setError(e instanceof Error ? e.message : "保存失败，请重试。");
          return false;
        })
        .finally(() => setSaving(false));
      queue.current = task;
      return task;
    },
    [],
  );
  const updateRecord = useCallback(
    (id: string, patch: Partial<LocalRecord>, level = 5) =>
      commit((p) => {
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
      }),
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
    (id: string, draft: Draft) =>
      commit((p) => ({ ...p, drafts: { ...p.drafts, [id]: draft } })),
    [commit],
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
  const reset = useCallback(() => commit(() => emptyProgress()), [commit]);
  const value = useMemo(
    () => ({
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
      saveSession,
      savePractice,
      importDocument,
      reset,
    }),
    [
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
