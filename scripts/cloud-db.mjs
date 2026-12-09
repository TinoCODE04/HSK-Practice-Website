import pg from "pg";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { cloudConfig, redactCloudError } from "./cloud-db-config.mjs";
const secrets = [process.env.DATABASE_URL, process.env.DATABASE_DIRECT_URL];
const cwd = fileURLToPath(new URL("../", import.meta.url));
async function check(connectionString) {
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 15000,
  });
  try {
    await client.connect();
    await client.query("SELECT 1");
    console.log("线上 PostgreSQL 连接成功。");
    const counts = {};
    for (const table of [
      "vocabulary",
      "grammar",
      "characters",
      "exams",
      "questions",
      "idioms",
    ]) {
      const exists = await client.query("SELECT to_regclass($1) AS name", [
        `public.${table}`,
      ]);
      // Names come only from this fixed list, never from environment/user input.
      counts[table] = exists.rows[0].name
        ? Number(
            (
              await client.query(
                `SELECT count(*) AS total FROM public.${table}`,
              )
            ).rows[0].total,
          )
        : 0;
    }
    console.log(JSON.stringify(counts, null, 2));
    return counts;
  } finally {
    await client.end().catch(() => {});
  }
}
try {
  const config = cloudConfig(process.env);
  await check(config.importUrl);
  if (process.argv.includes("--import")) {
    for (const script of [
      "scripts/migrate.mjs",
      "scripts/import-content.mjs",
    ]) {
      console.log(
        script.endsWith("migrate.mjs")
          ? "正在创建或更新线上数据表……"
          : "正在导入公共学习内容，请等待完成……",
      );
      const result = spawnSync(process.execPath, [script], {
        cwd,
        env: { ...process.env, DATABASE_URL: config.importUrl },
        encoding: "utf8",
        maxBuffer: 8 * 1024 * 1024,
      });
      if (result.stdout)
        process.stdout.write(redactCloudError(result.stdout, secrets));
      if (result.stderr)
        process.stderr.write(redactCloudError(result.stderr, secrets));
      if (result.error || result.status !== 0)
        throw new Error("线上初始化未完成，请检查上面的错误后重试。");
    }
    const counts = await check(config.appUrl);
    if (counts.vocabulary < 5400 || counts.exams < 3 || counts.idioms < 130)
      throw new Error(
        "网站连接地址中的学习资料不完整，请检查两个连接串是否指向同一数据库与分支。",
      );
    console.log(
      "初始化完成。请在 Netlify 配置 DATABASE_URL 并重新部署；本机 .env.local 未修改。",
    );
  } else console.log("本次只检查连接和内容数量；初始化内容请使用 --import。");
} catch (error) {
  console.error(
    redactCloudError(
      error instanceof Error ? error.message : "线上初始化失败。",
      secrets,
    ),
  );
  process.exitCode = 1;
}
