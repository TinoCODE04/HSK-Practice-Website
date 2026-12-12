"use client";
import { useCallback, useEffect, useState } from "react";
import { useStudy } from "@/components/study-provider";
import {
  loadStudyTime,
  STUDY_TIME_CHANGED,
  studyTimeZone,
} from "@/lib/study-time-client";
import type { StudyTimeOverview } from "@/lib/study-time-types";

type Snapshot = {
  key: string;
  data: StudyTimeOverview | null;
  loading: boolean;
  error: string;
};
export function useStudyTime(days: 7 | 30, offset = 0) {
  const { userId, ready } = useStudy();
  const [revision, setRevision] = useState(0);
  const key = `${userId}:${days}:${offset}`;
  const [snapshot, setSnapshot] = useState<Snapshot>({
    key: "",
    data: null,
    loading: true,
    error: "",
  });
  const retry = useCallback(() => setRevision((current) => current + 1), []);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") retry();
    };
    const changed = (event: Event) => {
      const detail = (event as CustomEvent<{ ownerId?: string }>).detail;
      if (!detail?.ownerId || detail.ownerId === userId) refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(STUDY_TIME_CHANGED, changed);
    const calendarKey = () =>
      `${studyTimeZone()}:${new Date().toLocaleDateString("en-CA")}`;
    let calendar = calendarKey();
    const timer = window.setInterval(() => {
      const next = calendarKey();
      if (next !== calendar) {
        calendar = next;
        refresh();
      }
    }, 60_000);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(STUDY_TIME_CHANGED, changed);
    };
  }, [userId, retry]);
  useEffect(() => {
    if (!ready || !userId) return;
    const controller = new AbortController();
    setSnapshot((current) => ({
      key,
      data: current.key === key ? current.data : null,
      loading: true,
      error: "",
    }));
    loadStudyTime(userId, days, offset, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted)
          setSnapshot({ key, data, loading: false, error: "" });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setSnapshot((current) => ({
            key,
            data: current.key === key ? current.data : null,
            loading: false,
            error:
              error instanceof Error
                ? error.message
                : "无法读取学习时间，请重试。",
          }));
      });
    return () => controller.abort();
  }, [userId, ready, days, offset, key, revision]);
  // Guard at render time, before effect cleanup, so another account's history
  // cannot flash for a frame during an account switch.
  return snapshot.key === key && ready
    ? {
        data: snapshot.data,
        loading: snapshot.loading,
        error: snapshot.error,
        retry,
      }
    : { data: null, loading: true, error: "", retry };
}
