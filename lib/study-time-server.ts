import type { Pool, PoolClient } from "pg";
import type {
  LearningInterval,
  LearningTimeBackup,
  StudyTimeOverview,
} from "./study-time-types";
import {
  aggregateStudyTime,
  getStudyTimeRange,
} from "./study-time-aggregation";
import {
  MAX_LEARNING_TIME_INTERVALS,
  MAX_STUDY_INTERVAL_MS,
  StudyTimeValidationError,
  validateLearningInterval,
  validateLearningTimeBackup,
} from "./study-time-validation";

export class StudyTimeConflictError extends Error {
  constructor() {
    super("同一学习时段的起点、模块或级别不能更改，请保留备份并重试。");
    this.name = "StudyTimeConflictError";
  }
}

export class StudyTimeResetError extends Error {
  constructor(public readonly generation: number) {
    super("学习时间已在其他页面重置或替换，旧学习时段已取消。请继续学习。");
    this.name = "StudyTimeResetError";
  }
}

type StudyRow = {
  id: string;
  module: LearningInterval["module"];
  level: LearningInterval["level"];
  started_at: Date;
  ended_at: Date;
};
function intervalFromRow(row: StudyRow): LearningInterval {
  return {
    id: row.id,
    module: row.module,
    level: row.level,
    startedAt: row.started_at.toISOString(),
    endedAt: row.ended_at.toISOString(),
  };
}

async function accountTransaction<T>(
  pool: Pool,
  userId: string,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Checkpoints, replace imports and resets for one account serialize. Ownership
    // always comes from the authenticated session supplied by the route.
    const owner = await client.query(
      "SELECT id FROM hsk_user WHERE id=$1 FOR UPDATE",
      [userId],
    );
    if (!owner.rowCount)
      throw new StudyTimeValidationError("登录已失效，请重新登录。", 401);
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function upsertIntervals(
  client: PoolClient,
  userId: string,
  intervals: LearningInterval[],
) {
  for (let start = 0; start < intervals.length; start += 1000) {
    const batch = intervals.slice(start, start + 1000);
    const result = await client.query(
      `INSERT INTO hsk_study_sessions(user_id,id,module,level,started_at,ended_at)
       SELECT $1,item.id,item.module,item.level,item."startedAt",item."endedAt"
       FROM jsonb_to_recordset($2::jsonb) AS item(id text,module text,level smallint,"startedAt" timestamptz,"endedAt" timestamptz)
       ON CONFLICT(user_id,id) DO UPDATE SET ended_at=GREATEST(hsk_study_sessions.ended_at,EXCLUDED.ended_at)
       WHERE hsk_study_sessions.started_at=EXCLUDED.started_at
         AND hsk_study_sessions.module=EXCLUDED.module
         AND hsk_study_sessions.level IS NOT DISTINCT FROM EXCLUDED.level
       RETURNING id`,
      [userId, JSON.stringify(batch)],
    );
    if (result.rowCount !== batch.length) throw new StudyTimeConflictError();
  }
}

// Call only while holding the account's hsk_user row lock. Existing accounts
// start at generation zero until their first reset or replacement.
async function currentGeneration(client: PoolClient, userId: string) {
  const result = await client.query<{ generation: number }>(
    "SELECT COALESCE((SELECT generation FROM hsk_study_time_state WHERE user_id=$1),0) AS generation",
    [userId],
  );
  return result.rows[0].generation;
}

async function advanceGeneration(client: PoolClient, userId: string) {
  const result = await client.query<{ generation: number }>(
    `INSERT INTO hsk_study_time_state(user_id,generation) VALUES($1,1)
     ON CONFLICT(user_id) DO UPDATE SET generation=hsk_study_time_state.generation+1
     RETURNING generation`,
    [userId],
  );
  return result.rows[0].generation;
}

export async function readAccountStudyTimeGeneration(
  pool: Pool,
  userId: string,
): Promise<number> {
  return accountTransaction(pool, userId, (client) =>
    currentGeneration(client, userId),
  );
}

export async function writeAccountStudyInterval(
  pool: Pool,
  userId: string,
  input: unknown,
  now = Date.now(),
  generation = 0,
): Promise<number> {
  if (!Number.isSafeInteger(generation) || generation < 0)
    throw new StudyTimeValidationError("学习时间版本不正确。");
  const interval = validateLearningInterval(input, now);
  return accountTransaction(pool, userId, async (client) => {
    const current = await currentGeneration(client, userId);
    if (generation !== current) throw new StudyTimeResetError(current);
    await upsertIntervals(client, userId, [interval]);
    return current;
  });
}

export async function importAccountLearningTime(
  pool: Pool,
  userId: string,
  mode: "merge" | "replace",
  input: unknown,
  now = Date.now(),
): Promise<number> {
  if (mode !== "merge" && mode !== "replace")
    throw new StudyTimeValidationError("请选择合并或替换学习时间。");
  const backup = validateLearningTimeBackup(input, now);
  return accountTransaction(pool, userId, async (client) => {
    const generation =
      mode === "replace"
        ? await advanceGeneration(client, userId)
        : await currentGeneration(client, userId);
    if (mode === "replace")
      await client.query("DELETE FROM hsk_study_sessions WHERE user_id=$1", [
        userId,
      ]);
    await upsertIntervals(client, userId, backup.intervals);
    return generation;
  });
}

export async function clearAccountStudyTime(
  pool: Pool,
  userId: string,
): Promise<number> {
  return accountTransaction(pool, userId, async (client) => {
    const generation = await advanceGeneration(client, userId);
    await client.query("DELETE FROM hsk_study_sessions WHERE user_id=$1", [
      userId,
    ]);
    return generation;
  });
}

export async function exportAccountLearningTime(
  pool: Pool,
  userId: string,
): Promise<LearningTimeBackup> {
  const result = await pool.query<StudyRow>(
    "SELECT id,module,level,started_at,ended_at FROM hsk_study_sessions WHERE user_id=$1 ORDER BY started_at,id LIMIT $2",
    [userId, MAX_LEARNING_TIME_INTERVALS + 1],
  );
  if (result.rows.length > MAX_LEARNING_TIME_INTERVALS)
    throw new StudyTimeValidationError(
      "学习时间超过十万个时段，暂时无法一次导出，请联系维护者。",
      413,
    );
  return { version: 1, intervals: result.rows.map(intervalFromRow) };
}

export async function readAccountStudyTime(
  pool: Pool,
  userId: string,
  options: { days: number; timeZone: string; offset: number; now?: number },
): Promise<StudyTimeOverview> {
  const range = getStudyTimeRange(options.timeZone, options.days, options.now);
  if (
    !Number.isSafeInteger(options.offset) ||
    options.offset < 0 ||
    options.offset > 1_000_000
  )
    throw new StudyTimeValidationError("学习时段页码不正确。");
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const history = await client.query<StudyRow>(
      `SELECT id,module,level,started_at,ended_at FROM hsk_study_sessions
       WHERE user_id=$1 AND started_at >= $2 AND started_at < $3 AND ended_at > $4`,
      [
        userId,
        new Date(range.start - MAX_STUDY_INTERVAL_MS),
        new Date(range.end),
        new Date(range.start),
      ],
    );
    const recent = await client.query<StudyRow>(
      "SELECT id,module,level,started_at,ended_at FROM hsk_study_sessions WHERE user_id=$1 ORDER BY started_at DESC,id LIMIT 8 OFFSET $2",
      [userId, options.offset],
    );
    const count = await client.query<{ count: string }>(
      "SELECT count(*) AS count FROM hsk_study_sessions WHERE user_id=$1",
      [userId],
    );
    await client.query("COMMIT");
    return {
      userId,
      timeZone: range.timeZone,
      ...aggregateStudyTime(history.rows.map(intervalFromRow), range),
      recent: recent.rows.map((row) => ({
        ...intervalFromRow(row),
        seconds: (row.ended_at.getTime() - row.started_at.getTime()) / 1000,
      })),
      totalSessions: Number(count.rows[0].count),
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
