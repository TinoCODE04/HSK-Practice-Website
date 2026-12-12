import {
  STUDY_MODULES,
  type LearningInterval,
  type StudyModule,
} from "./study-time-types";
export type StudyContext = { module: StudyModule; level: 4 | 5 | 6 | null };
export function studyContextForPath(
  path: string | null,
  level: number,
): StudyContext | null {
  const module = path?.split("/")[1];
  if (!STUDY_MODULES.includes(module as StudyModule)) return null;
  return {
    module: module as StudyModule,
    level: module === "idioms" ? null : level === 4 || level === 6 ? level : 5,
  };
}

/** Pure foreground clock; wall time and IDs are injectable for deterministic tests. */
export class StudyClock {
  private readonly now: () => number;
  private readonly createId: () => string;
  private generation: number | undefined;
  private observedAt: number;
  private lastInteraction = -Infinity;
  private visible = false;
  private focused = false;
  private suspended = true;
  private context: StudyContext | null = null;
  private active: {
    interval: LearningInterval;
    start: number;
    end: number;
  } | null = null;
  private pending = new Map<string, LearningInterval>();
  private emitted = new Map<string, string>();
  constructor(
    options: {
      now?: () => number;
      createId?: () => string;
      generation?: number;
    } = {},
  ) {
    this.now = options.now ?? (() => Date.now());
    this.createId = options.createId ?? (() => crypto.randomUUID());
    this.generation = options.generation;
    this.observedAt = this.now();
  }
  private start(at: number) {
    if (!this.context || !this.visible || !this.focused || this.suspended)
      return;
    this.active = {
      start: at,
      end: at,
      interval: {
        id: this.createId(),
        ...(this.generation === undefined
          ? {}
          : { generation: this.generation }),
        ...this.context,
        startedAt: new Date(at).toISOString(),
        endedAt: new Date(at).toISOString(),
      },
    };
  }
  private finish() {
    if (!this.active) return;
    const { interval, end, start } = this.active;
    if (end > start)
      this.pending.set(interval.id, {
        ...interval,
        endedAt: new Date(end).toISOString(),
      });
    this.active = null;
  }
  /** Returns true when a final interval needs immediate persistence. */
  tick(): boolean {
    const at = this.now(),
      gap = at - this.observedAt;
    this.observedAt = at;
    if (gap < 0 || gap > 20_000) {
      const hadActive = this.active !== null;
      this.finish();
      this.suspended = true;
      return hadActive;
    }
    if (!this.active) return false;
    const cutoff = Math.min(at, this.lastInteraction + 120_000);
    let rotated = false;
    while (this.active && cutoff >= this.active.start + 1_800_000) {
      const boundary = this.active.start + 1_800_000;
      this.active.end = boundary;
      this.finish();
      rotated = true;
      if (boundary < this.lastInteraction + 120_000) this.start(boundary);
    }
    if (this.active) this.active.end = Math.max(this.active.end, cutoff);
    if (at >= this.lastInteraction + 120_000) {
      this.finish();
      this.suspended = true;
      return true;
    }
    return rotated;
  }
  setContext(context: StudyContext | null) {
    this.tick();
    if (
      this.context?.module === context?.module &&
      this.context?.level === context?.level
    )
      return;
    this.finish();
    this.context = context;
    // Navigation is a foreground interaction; excluded pages still never start.
    if (this.visible && this.focused) this.interact();
  }
  setPresence(visible: boolean, focused: boolean) {
    this.tick();
    const regained =
      visible && focused && (!this.visible || !this.focused || this.suspended);
    this.visible = visible;
    this.focused = focused;
    if (!visible || !focused) this.finish();
    if (regained) this.interact();
  }
  interact() {
    this.tick();
    if (!this.visible || !this.focused) return;
    this.lastInteraction = this.now();
    this.suspended = false;
    if (!this.active) this.start(this.lastInteraction);
  }
  stop() {
    this.tick();
    this.finish();
    this.suspended = true;
  }
  /** An explicit history reset retires all old timestamps, including unsaved ones. */
  resetGeneration(generation: number) {
    if (!Number.isSafeInteger(generation) || generation < 0)
      throw new Error("学习时间版本不正确，请重试。");
    if (generation <= (this.generation ?? -1)) return;
    this.generation = generation;
    this.active = null;
    this.pending.clear();
    this.emitted.clear();
    const at = this.now();
    this.observedAt = at;
    if (!this.suspended && this.visible && this.focused) {
      this.lastInteraction = at;
      this.start(at);
    }
  }
  checkpoint(): LearningInterval[] {
    this.tick();
    const rows = new Map(this.pending);
    this.pending.clear();
    if (this.active && this.active.end > this.active.start)
      rows.set(this.active.interval.id, {
        ...this.active.interval,
        endedAt: new Date(this.active.end).toISOString(),
      });
    const changed: LearningInterval[] = [];
    for (const row of rows.values()) {
      if (this.emitted.get(row.id) !== row.endedAt) {
        changed.push(row);
        this.emitted.set(row.id, row.endedAt);
      }
      if (row.id !== this.active?.interval.id) this.emitted.delete(row.id);
    }
    return changed;
  }
}
