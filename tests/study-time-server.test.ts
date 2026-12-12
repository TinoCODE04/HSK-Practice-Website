import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";
import {
  writeAccountStudyInterval,
  readAccountStudyTime,
  exportAccountLearningTime,
  importAccountLearningTime,
  clearAccountStudyTime,
  readAccountStudyTimeGeneration,
  StudyTimeConflictError,
} from "../lib/study-time-server";
import type { LearningInterval } from "../lib/study-time-types";

test(
  "late checkpoints cannot restore time after another tab resets or replaces it",
  { skip: !process.env.HSK_ACCOUNT_TEST_DB, timeout: 30000 },
  async () => {
    const pool = new pg.Pool({
      connectionString: process.env.HSK_ACCOUNT_TEST_DB,
      max: 3,
    });
    const userId = `study-generation-${randomBytes(8).toString("hex")}`;
    const now = Date.now();
    const interval: LearningInterval = {
      id: "delayed-checkpoint",
      module: "vocabulary",
      level: 5,
      startedAt: new Date(now - 120_000).toISOString(),
      endedAt: new Date(now - 100_000).toISOString(),
    };
    try {
      await pool.query(
        'INSERT INTO hsk_user(id,name,email,"emailVerified","createdAt","updatedAt") VALUES($1,$1,$2,true,now(),now())',
        [userId, `${userId}@example.com`],
      );
      assert.equal(await readAccountStudyTimeGeneration(pool, userId), 0);
      await writeAccountStudyInterval(pool, userId, interval);
      await clearAccountStudyTime(pool, userId);
      await assert.rejects(
        () => writeAccountStudyInterval(pool, userId, interval, now, 0),
        { name: "StudyTimeResetError", generation: 1 },
      );
      assert.deepEqual(
        (await exportAccountLearningTime(pool, userId)).intervals,
        [],
      );
      assert.equal(
        await writeAccountStudyInterval(pool, userId, interval, now, 1),
        1,
      );

      const replacement = {
        ...interval,
        id: "imported-interval",
        module: "grammar" as const,
      };
      assert.equal(
        await importAccountLearningTime(pool, userId, "replace", {
          version: 1,
          intervals: [replacement],
        }),
        2,
      );
      await assert.rejects(
        () => writeAccountStudyInterval(pool, userId, interval, now, 1),
        { name: "StudyTimeResetError", generation: 2 },
      );
      await assert.rejects(
        () =>
          writeAccountStudyInterval(
            pool,
            userId,
            {
              ...replacement,
              endedAt: new Date(now - 80_000).toISOString(),
            },
            now,
            1,
          ),
        { name: "StudyTimeResetError", generation: 2 },
      );
      assert.deepEqual(
        (await exportAccountLearningTime(pool, userId)).intervals,
        [replacement],
      );
      assert.equal(
        await writeAccountStudyInterval(pool, userId, interval, now, 2),
        2,
      );
      const backup = await exportAccountLearningTime(pool, userId);
      assert.equal(
        await importAccountLearningTime(pool, userId, "merge", backup),
        2,
      );
      assert.equal(
        await importAccountLearningTime(pool, userId, "merge", backup),
        2,
      );
      assert.deepEqual(await exportAccountLearningTime(pool, userId), backup);
      assert.equal(await readAccountStudyTimeGeneration(pool, userId), 2);
    } finally {
      await pool.query("DELETE FROM hsk_user WHERE id=$1", [userId]);
      await pool.end();
    }
  },
);

test(
  "a checkpoint queued behind a reset checks generation only after acquiring the account lock",
  { skip: !process.env.HSK_ACCOUNT_TEST_DB, timeout: 30000 },
  async () => {
    const userId = `study-lock-${randomBytes(8).toString("hex")}`;
    const pool = new pg.Pool({
      connectionString: process.env.HSK_ACCOUNT_TEST_DB,
      max: 4,
      application_name: userId,
    });
    const now = Date.now();
    const interval: LearningInterval = {
      id: "queued-checkpoint",
      module: "grammar",
      level: 4,
      startedAt: new Date(now - 120_000).toISOString(),
      endedAt: new Date(now - 100_000).toISOString(),
    };
    let blocker: pg.PoolClient | undefined;
    let reset: Promise<number> | undefined;
    let late: Promise<void> | undefined;
    const waitForBlockedWriters = async (expected: number) => {
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const result = await pool.query<{ count: number }>(
          `SELECT count(*)::int AS count FROM pg_stat_activity
           WHERE application_name=$1 AND wait_event_type='Lock'
             AND query='SELECT id FROM hsk_user WHERE id=$1 FOR UPDATE'`,
          [userId],
        );
        if (result.rows[0].count === expected) return;
        await delay(10);
      }
      assert.fail(`Expected ${expected} writers waiting for the account lock`);
    };
    try {
      await pool.query(
        'INSERT INTO hsk_user(id,name,email,"emailVerified","createdAt","updatedAt") VALUES($1,$1,$2,true,now(),now())',
        [userId, `${userId}@example.com`],
      );
      blocker = await pool.connect();
      await blocker.query("BEGIN");
      await blocker.query("SELECT id FROM hsk_user WHERE id=$1 FOR UPDATE", [
        userId,
      ]);
      reset = clearAccountStudyTime(pool, userId);
      await waitForBlockedWriters(1);
      late = assert.rejects(
        () => writeAccountStudyInterval(pool, userId, interval, now, 0),
        { name: "StudyTimeResetError", generation: 1 },
      );
      await waitForBlockedWriters(2);
      await blocker.query("COMMIT");
      blocker.release();
      blocker = undefined;
      assert.equal(await reset, 1);
      await late;
      assert.deepEqual(
        (await exportAccountLearningTime(pool, userId)).intervals,
        [],
      );
    } finally {
      if (blocker) {
        await blocker.query("ROLLBACK");
        blocker.release();
      }
      await Promise.allSettled([reset, late]);
      await pool.query("DELETE FROM hsk_user WHERE id=$1", [userId]);
      await pool.end();
    }
  },
);

test(
  "a database failure during replace rolls back both its generation and deleted intervals",
  { skip: !process.env.HSK_ACCOUNT_TEST_DB, timeout: 30000 },
  async () => {
    // A connection-local copy lets PostgreSQL reject the imported row without
    // altering the shared table or replacing any transaction behavior with mocks.
    const pool = new pg.Pool({
      connectionString: process.env.HSK_ACCOUNT_TEST_DB,
      max: 1,
    });
    const userId = `study-rollback-${randomBytes(8).toString("hex")}`;
    const now = Date.now();
    const interval: LearningInterval = {
      id: "original-interval",
      module: "writing",
      level: null,
      startedAt: new Date(now - 120_000).toISOString(),
      endedAt: new Date(now - 100_000).toISOString(),
    };
    try {
      await pool.query(
        `CREATE TEMP TABLE hsk_study_sessions (
          LIKE public.hsk_study_sessions INCLUDING ALL,
          CONSTRAINT study_time_replace_failure CHECK (id <> 'replace-must-fail')
        )`,
      );
      await pool.query(
        'INSERT INTO hsk_user(id,name,email,"emailVerified","createdAt","updatedAt") VALUES($1,$1,$2,true,now(),now())',
        [userId, `${userId}@example.com`],
      );
      assert.equal(await clearAccountStudyTime(pool, userId), 1);
      await writeAccountStudyInterval(pool, userId, interval, now, 1);
      await assert.rejects(
        () =>
          importAccountLearningTime(pool, userId, "replace", {
            version: 1,
            intervals: [{ ...interval, id: "replace-must-fail" }],
          }),
        { code: "23514" },
      );
      assert.equal(await readAccountStudyTimeGeneration(pool, userId), 1);
      assert.deepEqual(
        (await exportAccountLearningTime(pool, userId)).intervals,
        [interval],
      );
      assert.equal(
        await writeAccountStudyInterval(pool, userId, interval, now, 1),
        1,
      );
    } finally {
      await pool.query("DELETE FROM hsk_user WHERE id=$1", [userId]);
      await pool.end();
    }
  },
);

test(
  "PostgreSQL study time preserves checkpoint identity, account isolation and transactional import",
  { skip: !process.env.HSK_ACCOUNT_TEST_DB, timeout: 30000 },
  async () => {
    const pool = new pg.Pool({
      connectionString: process.env.HSK_ACCOUNT_TEST_DB,
      max: 3,
    });
    const suffix = randomBytes(8).toString("hex"),
      users = [`study-a-${suffix}`, `study-b-${suffix}`];
    const now = Date.now(),
      start = now - 120_000;
    const interval: LearningInterval = {
      id: "same-stable-id",
      module: "vocabulary",
      level: 5,
      startedAt: new Date(start).toISOString(),
      endedAt: new Date(start + 20_000).toISOString(),
    };
    try {
      for (const id of users)
        await pool.query(
          'INSERT INTO hsk_user(id,name,email,"emailVerified","createdAt","updatedAt") VALUES($1,$1,$2,true,now(),now())',
          [id, `${id}@example.com`],
        );
      await writeAccountStudyInterval(pool, users[0], interval);
      await Promise.all([
        writeAccountStudyInterval(pool, users[0], {
          ...interval,
          endedAt: new Date(start + 40_000).toISOString(),
        }),
        writeAccountStudyInterval(pool, users[0], interval),
      ]);
      assert.equal(
        (await exportAccountLearningTime(pool, users[0])).intervals[0].endedAt,
        new Date(start + 40_000).toISOString(),
      );
      await assert.rejects(
        () =>
          writeAccountStudyInterval(pool, users[0], {
            ...interval,
            module: "grammar",
          }),
        StudyTimeConflictError,
      );
      await assert.rejects(
        () =>
          writeAccountStudyInterval(pool, users[0], { ...interval, level: 6 }),
        StudyTimeConflictError,
      );
      await assert.rejects(
        () =>
          writeAccountStudyInterval(pool, users[0], {
            ...interval,
            startedAt: new Date(start - 1000).toISOString(),
          }),
        StudyTimeConflictError,
      );
      await writeAccountStudyInterval(pool, users[1], {
        ...interval,
        module: "writing",
      });
      assert.equal(
        (await exportAccountLearningTime(pool, users[0])).intervals[0].module,
        "vocabulary",
      );
      assert.equal(
        (await exportAccountLearningTime(pool, users[1])).intervals[0].module,
        "writing",
      );

      const other = {
        ...interval,
        id: "new-import",
        endedAt: new Date(start + 60_000).toISOString(),
      };
      await importAccountLearningTime(pool, users[0], "merge", {
        version: 1,
        intervals: [
          other,
          { ...interval, endedAt: new Date(start + 50_000).toISOString() },
        ],
      });
      assert.equal(
        (await exportAccountLearningTime(pool, users[0])).intervals.length,
        2,
      );
      assert.equal(
        (await exportAccountLearningTime(pool, users[0])).intervals.find(
          (row) => row.id === interval.id,
        )?.endedAt,
        new Date(start + 50_000).toISOString(),
      );
      await assert.rejects(
        () =>
          importAccountLearningTime(pool, users[0], "merge", {
            version: 1,
            intervals: [
              { ...other, id: "must-roll-back" },
              { ...interval, module: "practice" },
            ],
          }),
        StudyTimeConflictError,
      );
      assert.equal(
        (await exportAccountLearningTime(pool, users[0])).intervals.length,
        2,
      );
      await assert.rejects(() =>
        importAccountLearningTime(pool, users[0], "replace", {
          version: 1,
          intervals: [{ ...interval, endedAt: "invalid" }],
        }),
      );
      assert.equal(
        (await exportAccountLearningTime(pool, users[0])).intervals.length,
        2,
      );
      const generation = await importAccountLearningTime(
        pool,
        users[0],
        "replace",
        {
          version: 1,
          intervals: [other],
        },
      );
      assert.equal(
        (await exportAccountLearningTime(pool, users[0])).intervals.length,
        1,
      );

      for (let index = 0; index < 10; index++) {
        await writeAccountStudyInterval(
          pool,
          users[0],
          {
            ...interval,
            id: `page-${index}`,
            startedAt: new Date(start - (index + 1) * 60_000).toISOString(),
            endedAt: new Date(
              start - (index + 1) * 60_000 + 10_000,
            ).toISOString(),
          },
          now,
          generation,
        );
      }
      await writeAccountStudyInterval(
        pool,
        users[0],
        {
          ...interval,
          id: "historical",
          startedAt: "2001-01-01T00:00:00.000Z",
          endedAt: "2001-01-01T00:00:30.000Z",
        },
        now,
        generation,
      );
      const first = await readAccountStudyTime(pool, users[0], {
        days: 7,
        timeZone: "UTC",
        offset: 0,
        now,
      });
      const second = await readAccountStudyTime(pool, users[0], {
        days: 7,
        timeZone: "UTC",
        offset: 8,
        now,
      });
      assert.equal(first.userId, users[0]);
      assert.equal(first.totalSessions, 12);
      assert.equal(first.recent.length, 8);
      assert.equal(second.recent.length, 4);
      assert.equal(
        new Set([...first.recent, ...second.recent].map((row) => row.id)).size,
        12,
      );
      assert.equal(second.recent.at(-1)?.id, "historical");
      assert.equal(first.totalSeconds, 160);
      assert.equal(
        first.modules.reduce((sum, module) => sum + module.seconds, 0),
        160,
      );
      await clearAccountStudyTime(pool, users[0]);
      assert.equal(
        (await exportAccountLearningTime(pool, users[0])).intervals.length,
        0,
      );
      assert.equal(
        (await exportAccountLearningTime(pool, users[1])).intervals.length,
        1,
      );
      assert.equal(await clearAccountStudyTime(pool, users[1]), 1);
      await writeAccountStudyInterval(pool, users[1], interval, now, 1);
      await pool.query("DELETE FROM hsk_user WHERE id=$1", [users[1]]);
      assert.equal(
        (
          await pool.query(
            "SELECT count(*)::int AS count FROM hsk_study_sessions WHERE user_id=$1",
            [users[1]],
          )
        ).rows[0].count,
        0,
      );
      assert.equal(
        (
          await pool.query(
            "SELECT count(*)::int AS count FROM hsk_study_time_state WHERE user_id=$1",
            [users[1]],
          )
        ).rows[0].count,
        0,
      );
    } finally {
      await pool.query("DELETE FROM hsk_user WHERE id=ANY($1::text[])", [
        users,
      ]);
      await pool.end();
    }
  },
);
