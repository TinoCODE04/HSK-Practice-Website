import {
  STUDY_MODULES,
  type LearningInterval,
  type LearningTimeBackup,
  type StudyModule,
} from "./study-time-types";

export const MAX_STUDY_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const MAX_LEARNING_TIME_INTERVALS = 100_000;
export const MAX_LEARNING_TIME_BODY_BYTES = 32 * 1024 * 1024;

/** Shared with backup settings; this module deliberately has no server imports. */
export class StudyTimeValidationError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "StudyTimeValidationError";
  }
}

function record(input: unknown): input is Record<string, unknown> {
  return !!input && typeof input === "object" && !Array.isArray(input);
}

function utcTimestamp(input: unknown): { text: string; ms: number } {
  if (
    typeof input !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(input)
  )
    throw new StudyTimeValidationError("学习时间必须使用有效的 UTC 日期。");
  const ms = Date.parse(input);
  const canonical = input.includes(".")
    ? input.replace(
        /\.(\d+)Z$/,
        (_, fraction: string) => `.${fraction.padEnd(3, "0")}Z`,
      )
    : input.replace("Z", ".000Z");
  if (
    !Number.isFinite(ms) ||
    input.startsWith("0000-") ||
    new Date(ms).toISOString() !== canonical
  )
    throw new StudyTimeValidationError("学习时间包含无效的日期。");
  return { text: canonical, ms };
}

export function validateLearningInterval(
  input: unknown,
  now = Date.now(),
): LearningInterval {
  if (!record(input))
    throw new StudyTimeValidationError("学习时段格式不正确。");
  if (
    typeof input.id !== "string" ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(input.id)
  )
    throw new StudyTimeValidationError("学习时段编号不正确。");
  if (
    !STUDY_MODULES.includes(input.module as StudyModule) ||
    ![4, 5, 6, null].includes(input.level as 4 | 5 | 6 | null)
  )
    throw new StudyTimeValidationError("学习时段的模块或级别不正确。");
  const start = utcTimestamp(input.startedAt),
    end = utcTimestamp(input.endedAt);
  if (
    !Number.isFinite(now) ||
    end.ms <= start.ms ||
    end.ms - start.ms > MAX_STUDY_INTERVAL_MS
  )
    throw new StudyTimeValidationError("学习时段须大于零且不超过六小时。");
  if (end.ms > now + 60_000)
    throw new StudyTimeValidationError(
      "学习时段不能超过当前时间，请检查设备时钟。",
    );
  return {
    id: input.id,
    module: input.module as StudyModule,
    level: input.level as 4 | 5 | 6 | null,
    startedAt: start.text,
    endedAt: end.text,
  };
}

export function validateLearningTimeBackup(
  input: unknown,
  now = Date.now(),
): LearningTimeBackup {
  if (!record(input) || input.version !== 1 || !Array.isArray(input.intervals))
    throw new StudyTimeValidationError("学习时间备份格式或版本不正确。");
  if (input.intervals.length > MAX_LEARNING_TIME_INTERVALS)
    throw new StudyTimeValidationError("学习时间备份最多包含十万个时段。", 413);
  const intervals = new Map<string, LearningInterval>();
  for (const value of input.intervals) {
    const interval = validateLearningInterval(value, now),
      previous = intervals.get(interval.id);
    if (
      previous &&
      (previous.startedAt !== interval.startedAt ||
        previous.module !== interval.module ||
        previous.level !== interval.level)
    )
      throw new StudyTimeValidationError(
        "备份中同一学习时段的起点、模块或级别不一致。",
      );
    if (!previous || previous.endedAt < interval.endedAt)
      intervals.set(interval.id, interval);
  }
  return { version: 1, intervals: [...intervals.values()] };
}
