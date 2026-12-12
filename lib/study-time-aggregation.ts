import {
  STUDY_MODULES,
  type LearningInterval,
  type StudyTimeOverview,
} from "./study-time-types";
import { StudyTimeValidationError } from "./study-time-validation";

type StudyDay = { date: string; start: number; end: number };
export type StudyTimeRange = {
  timeZone: string;
  start: number;
  end: number;
  days: StudyDay[];
};

function dateKey(formatter: Intl.DateTimeFormat, instant: number): string {
  const parts = formatter.formatToParts(instant);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)!.value)
    .join("-");
}

function shiftDate(date: string, count: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + count * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/** First instant belonging to this local date, including DST midnight changes. */
function localDateStart(date: string, formatter: Intl.DateTimeFormat): number {
  const midnight = Date.parse(`${date}T00:00:00Z`);
  let lo = midnight - 2 * 86_400_000,
    hi = midnight + 2 * 86_400_000;
  // Calendar dates are monotone over this window even when an offset skips a date.
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (dateKey(formatter, mid) < date) lo = mid;
    else hi = mid;
  }
  return hi;
}

export function getStudyTimeRange(
  timeZone: string,
  count: number,
  now = Date.now(),
): StudyTimeRange {
  if ((count !== 7 && count !== 30) || !Number.isFinite(now))
    throw new StudyTimeValidationError("请选择七天或三十天的学习时间。");
  let formatter: Intl.DateTimeFormat;
  try {
    if (
      typeof timeZone !== "string" ||
      !timeZone ||
      timeZone.length > 100 ||
      /^[+-]/.test(timeZone)
    )
      throw new Error();
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    throw new StudyTimeValidationError("浏览器时区不正确。");
  }
  const today = dateKey(formatter, now),
    dates = Array.from({ length: count + 1 }, (_, index) =>
      shiftDate(today, index - count + 1),
    );
  const starts = dates.map((date) => localDateStart(date, formatter));
  const days = dates.slice(0, -1).map((date, index) => ({
    date,
    start: starts[index],
    end: starts[index + 1],
  }));
  return { timeZone, start: starts[0], end: now, days };
}

export function aggregateStudyTime(
  intervals: LearningInterval[],
  range: StudyTimeRange,
): Pick<
  StudyTimeOverview,
  "days" | "todaySeconds" | "totalSeconds" | "modules"
> {
  const dayMs = range.days.map(() => 0),
    moduleMs = new Map(STUDY_MODULES.map((module) => [module, 0]));
  const ordered = intervals
    .map((interval) => ({
      ...interval,
      start: Date.parse(interval.startedAt),
      end: Math.min(Date.parse(interval.endedAt), range.end),
    }))
    .filter(
      (interval) => interval.end > range.start && interval.start < range.end,
    )
    .sort(
      (a, b) => a.start - b.start || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
  let coveredUntil = range.start,
    totalMs = 0;
  // Earlier intervals claim their full span. A later overlapping interval receives
  // only its uncovered tail; this forms the union and keeps module totals additive.
  for (const interval of ordered) {
    const start = Math.max(interval.start, coveredUntil, range.start),
      end = interval.end;
    if (end <= start) continue;
    const ms = end - start;
    totalMs += ms;
    moduleMs.set(interval.module, moduleMs.get(interval.module)! + ms);
    for (let index = 0; index < range.days.length; index++) {
      const day = range.days[index];
      dayMs[index] += Math.max(
        0,
        Math.min(end, day.end) - Math.max(start, day.start),
      );
    }
    coveredUntil = end;
  }
  return {
    days: range.days.map((day, index) => ({
      date: day.date,
      seconds: dayMs[index] / 1000,
    })),
    todaySeconds: dayMs.at(-1)! / 1000,
    totalSeconds: totalMs / 1000,
    modules: STUDY_MODULES.map((module) => ({
      module,
      seconds: moduleMs.get(module)! / 1000,
    })),
  };
}
