import { randomBytes } from "node:crypto";
import pg from "pg";
import { getMigrations } from "better-auth/db/migration";
import { createAppAuth } from "../lib/auth-config";

if (!process.env.DATABASE_URL) throw new Error("缺少 DATABASE_URL。");
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 1,
});
try {
  // The temporary secret is used only to describe the schema, never to run a login service.
  const auth = createAppAuth(pool, {
    ...process.env,
    BETTER_AUTH_SECRET:
      process.env.BETTER_AUTH_SECRET || randomBytes(32).toString("hex"),
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL || "http://127.0.0.1:3000",
  });
  const migration = await getMigrations(auth.options);
  if (process.argv.includes("--check")) {
    const exists = await pool.query(
      `SELECT to_regclass('public.hsk_learning_progress') AS progress,
        to_regclass('public.hsk_study_sessions') AS study_time,
        to_regclass('public.hsk_study_time_state') AS study_time_state,
        to_regclass('public.hsk_avatar_cleanup') AS avatar_cleanup,
        to_regclass('public.hsk_study_sessions_user_started_idx') AS study_time_index`,
    );
    console.log(
      JSON.stringify({
        create: [
          ...migration.toBeCreated.map((t) => t.table),
          ...(exists.rows[0].progress ? [] : ["hsk_learning_progress"]),
          ...(exists.rows[0].study_time ? [] : ["hsk_study_sessions"]),
          ...(exists.rows[0].study_time_state ? [] : ["hsk_study_time_state"]),
          ...(exists.rows[0].avatar_cleanup ? [] : ["hsk_avatar_cleanup"]),
        ],
        alter: [
          ...migration.toBeAdded.map((t) => t.table),
          ...(exists.rows[0].avatar_cleanup &&
          (
            await pool.query(
              "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='hsk_avatar_cleanup' AND column_name IN ('pathname','original_name','retained')",
            )
          ).rowCount !== 3
            ? ["hsk_avatar_cleanup"]
            : []),
        ],
        indexes: exists.rows[0].study_time_index
          ? []
          : ["hsk_study_sessions_user_started_idx"],
      }),
    );
  } else {
    await migration.runMigrations();
    await pool.query(`CREATE TABLE IF NOT EXISTS hsk_learning_progress (
      user_id text PRIMARY KEY REFERENCES hsk_user(id) ON DELETE CASCADE,
      document jsonb NOT NULL, revision integer NOT NULL DEFAULT 0,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS hsk_study_sessions (
      user_id text NOT NULL REFERENCES hsk_user(id) ON DELETE CASCADE,
      id text NOT NULL CHECK (id ~ '^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$'),
      module text NOT NULL CHECK (module IN ('vocabulary','grammar','idioms','characters','exams','practice','writing','collections')),
      level smallint CHECK (level IN (4,5,6)),
      started_at timestamptz NOT NULL,
      ended_at timestamptz NOT NULL CHECK (ended_at > started_at AND ended_at <= started_at + interval '6 hours'),
      PRIMARY KEY (user_id,id)
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS hsk_study_time_state (
      user_id text PRIMARY KEY REFERENCES hsk_user(id) ON DELETE CASCADE,
      generation integer NOT NULL DEFAULT 0 CHECK (generation >= 0)
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS hsk_study_sessions_user_started_idx
      ON hsk_study_sessions (user_id,started_at DESC,id) INCLUDE (ended_at)`);
    // No cascading FK: queued objects must still be removable after an account
    // is deleted. Each object is scoped by the server-derived owner hash.
    await pool.query(`CREATE TABLE IF NOT EXISTS hsk_avatar_cleanup (
      user_id text NOT NULL, version uuid NOT NULL,
      not_before timestamptz NOT NULL DEFAULT now(),
      pathname text, original_name text, retained boolean NOT NULL DEFAULT false,
      PRIMARY KEY(user_id,version)
    )`);
    await pool.query(`ALTER TABLE hsk_avatar_cleanup ADD COLUMN IF NOT EXISTS pathname text,
      ADD COLUMN IF NOT EXISTS original_name text,
      ADD COLUMN IF NOT EXISTS retained boolean NOT NULL DEFAULT false`);
    await pool.query(`UPDATE hsk_avatar_cleanup c SET retained=true FROM hsk_user u
      WHERE c.user_id=u.id AND u.image='/api/account/avatar?v=' || c.version::text AND c.retained=false`);
    console.log(
      "账号、会话、限流及个人学习记录表已就绪。现有公共学习内容未修改。",
    );
  }
} finally {
  await pool.end();
}
