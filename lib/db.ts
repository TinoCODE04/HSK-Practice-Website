import pg from "pg";
const globalDb = globalThis as typeof globalThis & { hskPool?: pg.Pool };
export function getPool(): pg.Pool {
  if (!process.env.DATABASE_URL)
    throw new Error("学习内容数据库尚未配置。请先启动 PostgreSQL 并导入资料。");
  if (!globalDb.hskPool)
    globalDb.hskPool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.PG_POOL_MAX ?? 5),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
  return globalDb.hskPool;
}
