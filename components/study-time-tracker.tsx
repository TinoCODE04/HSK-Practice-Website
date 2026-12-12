"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useStudy } from "./study-provider";
import { StudyClock, studyContextForPath } from "@/lib/study-clock";
import { getStudyTimeOutbox } from "@/lib/study-time-outbox";
import {
  loadStudyTimeGeneration,
  postLearningInterval,
  STUDY_TIME_RESET,
} from "@/lib/study-time-client";

type Runtime = {
  clock: StudyClock;
  save: (keepalive?: boolean, refresh?: boolean) => Promise<boolean>;
};

/** Mount once under StudyProvider, alongside the shared application shell. */
export function StudyTimeTracker() {
  const pathname = usePathname();
  const { userId, ready, document: progress, registerEditor } = useStudy();
  const level = progress.settings.level;
  const context = studyContextForPath(pathname, level);
  const latestContext = useRef(context);
  latestContext.current = context;
  const runtime = useRef<Runtime | null>(null);
  const [feedback, setFeedback] = useState({ ownerId: "", error: "" });

  useEffect(() => {
    if (!ready || !userId) return;
    let alive = true;
    const clock = new StudyClock();
    const outbox = getStudyTimeOutbox();
    let initialized = false;
    let generation: number | undefined;
    let initialization: Promise<void> | undefined;
    const report = (error: unknown) => {
      if (alive)
        setFeedback({
          ownerId: userId,
          error:
            error instanceof Error
              ? error.message
              : "学习时间尚未同步，请重试。",
        });
    };
    const retire = (nextGeneration: number) => {
      if (generation === undefined || nextGeneration > generation) {
        generation = nextGeneration;
        clock.resetGeneration(nextGeneration);
      }
      return outbox.retireGeneration(userId, generation);
    };
    const initialize = (): Promise<void> => {
      if (initialization) return initialization;
      initialization = loadStudyTimeGeneration(userId)
        .then(async (currentGeneration) => {
          if (!alive) return;
          await retire(currentGeneration);
          if (!alive || initialized) return;
          initialized = true;
          clock.setContext(latestContext.current);
          clock.setPresence(
            document.visibilityState === "visible",
            document.hasFocus(),
          );
        })
        .finally(() => {
          initialization = undefined;
        });
      return initialization;
    };
    const tasks = new Set<Promise<boolean>>();
    const save = (keepalive = false, refresh = false): Promise<boolean> => {
      // No clock or outbox timestamp is used before the account's reset version
      // is known. Focus/online/manual retries refresh it before draining old rows.
      if (!initialized || refresh) {
        if (!alive) return Promise.resolve(true);
        const task = initialize()
          .then(() => {
            if (!alive) return true;
            return save(keepalive);
          })
          .catch((error: unknown) => {
            report(error);
            return false;
          });
        tasks.add(task);
        void task.finally(() => tasks.delete(task));
        return task;
      }
      const intervals = clock.checkpoint();
      const savedGeneration = generation;
      if (keepalive) {
        // Start fetch synchronously during pagehide, while durable persistence
        // runs in parallel. Repeated stable IDs remain idempotent on the server.
        for (const interval of intervals)
          void postLearningInterval(userId, interval, {
            keepalive: true,
          }).catch(() => {});
      }
      const task = Promise.all(
        intervals.map((interval) => outbox.enqueue(userId, interval)),
      )
        .then(() =>
          outbox.flush(userId, (owner, interval) =>
            postLearningInterval(owner, interval, { keepalive }),
          ),
        )
        .then(() => {
          if (alive) setFeedback({ ownerId: userId, error: "" });
          return true;
        })
        .catch((error: unknown) => {
          if (
            savedGeneration !== undefined &&
            savedGeneration < (generation ?? 0)
          )
            return true;
          report(error);
          return false;
        });
      tasks.add(task);
      void task.finally(() => tasks.delete(task));
      return task;
    };
    const current: Runtime = { clock, save };
    runtime.current = current;
    const unregister = registerEditor(
      async () => {
        clock.stop();
        const finalSave = save();
        await Promise.all([...tasks]);
        return finalSave;
      },
      { kind: "study-time" },
    );
    const presence = () => {
      if (!initialized) {
        void save();
        return;
      }
      clock.setPresence(
        document.visibilityState === "visible",
        document.hasFocus(),
      );
      void save(
        false,
        document.visibilityState === "visible" && document.hasFocus(),
      );
    };
    const blur = () => {
      if (!initialized) return;
      clock.setPresence(document.visibilityState === "visible", false);
      void save();
    };
    const interact = () => {
      if (!initialized) return;
      // Actual input is also reliable evidence of focus after browser restoration.
      clock.setPresence(
        document.visibilityState === "visible",
        document.hasFocus(),
      );
      clock.interact();
    };
    const pagehide = () => {
      if (!initialized) return;
      clock.setPresence(false, false);
      void save(true);
    };
    const pageshow = () => {
      presence();
    };
    const online = () => {
      void save(false, true);
    };
    const reset = (event: Event) => {
      const detail = (
        event as CustomEvent<{ ownerId?: string; generation?: number }>
      ).detail;
      if (
        detail?.ownerId !== userId ||
        !Number.isSafeInteger(detail.generation) ||
        (detail.generation ?? -1) < 0
      )
        return;
      void retire(detail.generation as number)
        .then(() => {
          if (alive) setFeedback({ ownerId: userId, error: "" });
        })
        .catch(report);
    };
    const interactionEvents = [
      "pointerdown",
      "pointermove",
      "keydown",
      "input",
      "wheel",
      "touchmove",
    ] as const;
    for (const event of interactionEvents)
      document.addEventListener(event, interact, { passive: true });
    window.addEventListener("focus", presence);
    window.addEventListener("blur", blur);
    window.addEventListener("pagehide", pagehide);
    window.addEventListener("pageshow", pageshow);
    window.addEventListener("online", online);
    window.addEventListener(STUDY_TIME_RESET, reset);
    document.addEventListener("visibilitychange", presence);
    let lastCheckpoint = Date.now();
    const timer = window.setInterval(() => {
      if (!initialized) return;
      const ended = clock.tick();
      const now = Date.now();
      if (ended || now - lastCheckpoint >= 20_000 || now < lastCheckpoint) {
        lastCheckpoint = now;
        void save();
      }
    }, 5_000);
    void save();
    return () => {
      unregister();
      window.clearInterval(timer);
      for (const event of interactionEvents)
        document.removeEventListener(event, interact);
      window.removeEventListener("focus", presence);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pagehide", pagehide);
      window.removeEventListener("pageshow", pageshow);
      window.removeEventListener("online", online);
      window.removeEventListener(STUDY_TIME_RESET, reset);
      document.removeEventListener("visibilitychange", presence);
      alive = false;
      if (initialized) {
        clock.stop();
        void save(true);
      }
      if (runtime.current === current) runtime.current = null;
    };
  }, [userId, ready, registerEditor]);

  useEffect(() => {
    const current = runtime.current;
    if (!current) return;
    current.clock.setContext(studyContextForPath(pathname, level));
    void current.save();
  }, [pathname, level, ready, userId]);

  if (feedback.ownerId !== userId || !feedback.error) return null;
  return (
    <div role="status" aria-live="polite" className="study-time-sync-status">
      <span>{feedback.error}</span>{" "}
      <button
        type="button"
        onClick={() => {
          void runtime.current?.save(false, true);
        }}
      >
        重试同步
      </button>
    </div>
  );
}
