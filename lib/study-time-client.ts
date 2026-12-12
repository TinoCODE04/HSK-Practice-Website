import {
  STUDY_MODULES,
  type LearningInterval,
  type LearningTimeBackup,
  type StudyTimeOverview,
} from "./study-time-types";
import { getStudyTimeOutbox } from "./study-time-outbox";
import {
  validateLearningInterval,
  validateLearningTimeBackup,
} from "./study-time-validation";
export { validateLearningTimeBackup } from "./study-time-validation";

export const STUDY_TIME_CHANGED = "hsk-study-time-changed";
export const STUDY_TIME_RESET = "hsk-study-time-reset";
const ENDPOINT = "/api/account/study-time";
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const isSeconds = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
function resetGeneration(data: Record<string, unknown>): number {
  if (!Number.isSafeInteger(data.generation) || (data.generation as number) < 0)
    throw new Error("学习时间版本不完整，请重试。");
  return data.generation as number;
}
class StudyTimeResetError extends Error {
  constructor(public readonly generation: number) {
    super("旧的学习时间记录已随重置作废。");
  }
}

function validInterval(value: unknown): value is LearningInterval {
  try {
    validateLearningInterval(value);
    return true;
  } catch {
    return false;
  }
}
export function notifyStudyTimeChanged(ownerId: string) {
  if (typeof window !== "undefined")
    window.dispatchEvent(
      new CustomEvent(STUDY_TIME_CHANGED, { detail: { ownerId } }),
    );
}
export function notifyStudyTimeReset(ownerId: string, generation: number) {
  if (typeof window !== "undefined")
    window.dispatchEvent(
      new CustomEvent(STUDY_TIME_RESET, { detail: { ownerId, generation } }),
    );
  notifyStudyTimeChanged(ownerId);
}
export function studyTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}
async function request(
  ownerId: string,
  suffix = "",
  options: RequestInit = {},
): Promise<Record<string, unknown>> {
  if (!ownerId) throw new Error("请先登录后读取学习时间。");
  let response: Response;
  try {
    response = await fetch(ENDPOINT + suffix, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new Error("学习时间尚未同步，请检查网络后重试。");
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error("无法读取学习时间服务的回复，请重试。");
  }
  if (
    response.status === 409 &&
    isRecord(data) &&
    data.code === "STUDY_TIME_RESET"
  )
    throw new StudyTimeResetError(resetGeneration(data));
  if (!response.ok)
    throw new Error(
      isRecord(data) && typeof data.error === "string"
        ? data.error
        : "学习时间同步失败，请重试。",
    );
  if (!isRecord(data) || data.userId !== ownerId)
    throw new Error("账号已切换，请重新打开页面后重试。");
  return data;
}
const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export async function postLearningInterval(
  ownerId: string,
  interval: LearningInterval,
  options: { keepalive?: boolean } = {},
): Promise<void> {
  if (!validInterval(interval))
    throw new Error("学习时间记录不正确，无法同步。");
  try {
    await request(ownerId, "", {
      ...json("POST", {
        ownerId,
        interval,
        generation: interval.generation ?? 0,
      }),
      keepalive: options.keepalive,
    });
  } catch (error) {
    if (!(error instanceof StudyTimeResetError)) throw error;
    // The server intentionally retired this row; acknowledgement lets valid
    // current-generation rows continue instead of retrying old history forever.
    notifyStudyTimeReset(ownerId, error.generation);
    return;
  }
  notifyStudyTimeChanged(ownerId);
}
export async function loadStudyTimeGeneration(
  ownerId: string,
): Promise<number> {
  return resetGeneration(await request(ownerId, "?generation=1"));
}
export async function exportLearningTime(
  ownerId: string,
): Promise<LearningTimeBackup> {
  const data = await request(ownerId, "?export=1");
  return validateLearningTimeBackup(data.learningTime);
}
export async function importLearningTime(
  ownerId: string,
  backup: LearningTimeBackup,
  mode: "merge" | "replace",
): Promise<void> {
  const learningTime = validateLearningTimeBackup(backup);
  if (mode !== "merge" && mode !== "replace")
    throw new Error("请选择合并或替换学习时间记录。");
  if (mode === "merge")
    await getStudyTimeOutbox().flush(ownerId, postLearningInterval);
  const data = await request(
    ownerId,
    "",
    json("PUT", { ownerId, mode, learningTime }),
  );
  if (mode === "replace") {
    const generation = resetGeneration(data);
    notifyStudyTimeReset(ownerId, generation);
    await getStudyTimeOutbox().retireGeneration(ownerId, generation);
  }
  notifyStudyTimeChanged(ownerId);
}
export async function clearLearningTime(ownerId: string): Promise<void> {
  const data = await request(ownerId, "", json("DELETE", { ownerId }));
  const generation = resetGeneration(data);
  notifyStudyTimeReset(ownerId, generation);
  await getStudyTimeOutbox().retireGeneration(ownerId, generation);
  notifyStudyTimeChanged(ownerId);
}
export async function loadStudyTime(
  ownerId: string,
  days: 7 | 30,
  offset = 0,
  signal?: AbortSignal,
): Promise<StudyTimeOverview> {
  const query = new URLSearchParams({
    days: String(days),
    timeZone: studyTimeZone(),
    offset: String(Math.max(0, Math.trunc(offset))),
  });
  const data = await request(ownerId, `?${query}`, { signal });
  if (
    typeof data.timeZone !== "string" ||
    !isSeconds(data.todaySeconds) ||
    !isSeconds(data.totalSeconds) ||
    !Number.isSafeInteger(data.totalSessions) ||
    (data.totalSessions as number) < 0 ||
    !Array.isArray(data.days) ||
    !data.days.every(
      (day) =>
        isRecord(day) && typeof day.date === "string" && isSeconds(day.seconds),
    ) ||
    !Array.isArray(data.modules) ||
    !data.modules.every(
      (module) =>
        isRecord(module) &&
        STUDY_MODULES.includes(module.module as LearningInterval["module"]) &&
        isSeconds(module.seconds),
    ) ||
    !Array.isArray(data.recent) ||
    !data.recent.every(
      (row) =>
        validInterval(row) &&
        isSeconds((row as LearningInterval & { seconds: number }).seconds),
    )
  )
    throw new Error("学习时间数据不完整，请重试。");
  return data as StudyTimeOverview;
}
