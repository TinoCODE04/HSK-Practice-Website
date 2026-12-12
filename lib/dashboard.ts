import type { StudySession } from "./types";

export function durationParts(seconds: number): {
  value: number;
  unit: string;
} {
  const s = Math.max(0, Math.floor(seconds));
  if (s === 0) return { value: 0, unit: "分钟" };
  if (s < 60) return { value: s, unit: "秒" };
  return { value: Math.floor(s / 60), unit: "分钟" };
}
export function durationText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (!s) return "0 分钟";
  if (s < 60) return `${s} 秒`;
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60);
  return h ? `${h} 小时${m ? ` ${m} 分钟` : ""}` : `${m} 分钟`;
}
export function chartMaximum(seconds: number[]): number {
  const maxMinutes = Math.max(1, ...seconds.map((s) => s / 60));
  const step =
    maxMinutes <= 20
      ? 5
      : maxMinutes <= 60
        ? 15
        : maxMinutes <= 120
          ? 30
          : Math.ceil(maxMinutes / 4 / 30) * 30;
  return Math.max(step * 4, Math.ceil(maxMinutes / step) * step);
}
export function continueVocabulary(session?: StudySession): string {
  const id = session?.ids[session.index];
  return id ? `/vocabulary?id=${encodeURIComponent(id)}` : "/vocabulary";
}
