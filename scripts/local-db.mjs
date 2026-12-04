import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  lstatSync,
  realpathSync,
  symlinkSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

// PostgreSQL's Windows re-execution uses the active ANSI code page for paths.
// Both its binaries and its cluster therefore need an ASCII spelling. A junction
// preserves the real project-local files and creates no second database copy.
export function ensureAsciiProjectPath(projectRoot) {
  if (process.platform !== "win32" || /^[\x00-\x7f]*$/.test(projectRoot))
    return projectRoot;
  const alias = join(
    tmpdir(),
    `hsk-postgres-${createHash("sha256").update(realpathSync(projectRoot).toLowerCase()).digest("hex").slice(0, 12)}`,
  );
  if (!/^[\x00-\x7f]*$/.test(alias))
    throw new Error("PostgreSQL requires an ASCII Windows TEMP directory.");
  if (existsSync(alias)) {
    if (
      !lstatSync(alias).isSymbolicLink() ||
      realpathSync(alias).toLowerCase() !==
        realpathSync(projectRoot).toLowerCase()
    ) {
      throw new Error(
        "The PostgreSQL temporary path already points somewhere else.",
      );
    }
  } else {
    symlinkSync(projectRoot, alias, "junction");
  }
  return alias;
}

function run(file, args, options = {}) {
  return new Promise((accept, reject) => {
    const child = spawn(file, args, {
      windowsHide: true,
      stdio: "inherit",
      ...options,
    });
    child.once("error", reject);
    child.once("close", (code) =>
      code === 0
        ? accept()
        : reject(new Error(`PostgreSQL helper exited with code ${code}.`)),
    );
  });
}

export async function main() {
  const root = resolve(import.meta.dirname, "..");
  const nativeRoot = ensureAsciiProjectPath(root);
  if (nativeRoot !== root) {
    // Preserving the alias for dependency imports matters: otherwise Node
    // resolves @embedded-postgres back to a Unicode executable path.
    await run(
      process.execPath,
      [
        "--preserve-symlinks",
        "--preserve-symlinks-main",
        join(nativeRoot, "scripts", "local-db.mjs"),
        ...process.argv.slice(2),
      ],
      { cwd: nativeRoot },
    );
    return;
  }

  const dir = resolve(root, ".local-db");
  mkdirSync(dir, { recursive: true });
  const configFile = resolve(dir, "connection.json");
  const config = existsSync(configFile)
    ? JSON.parse(readFileSync(configFile, "utf8"))
    : { user: "hsk", password: randomBytes(24).toString("hex"), port: 54329 };
  if (!existsSync(configFile))
    writeFileSync(configFile, JSON.stringify(config), { mode: 0o600 });
  const databaseDir = resolve(dir, "cluster");
  const architecture = `${{ win32: "windows", darwin: "darwin", linux: "linux" }[process.platform]}-${process.arch}`;
  const { pg_ctl: pgCtl } = await import(`@embedded-postgres/${architecture}`);
  if (process.argv[2] === "stop") {
    if (existsSync(resolve(databaseDir, "postmaster.pid")))
      await run(pgCtl, ["-D", databaseDir, "-m", "fast", "-w", "stop"]);
    console.log("Local PostgreSQL stopped.");
    return;
  }

  const connectionString = `postgresql://${encodeURIComponent(config.user)}:${encodeURIComponent(config.password)}@127.0.0.1:${config.port}/hsk_study`;
  const envFile = resolve(root, ".env.local");
  if (!existsSync(envFile))
    writeFileSync(
      envFile,
      `DATABASE_URL=${connectionString}\nPG_POOL_MAX=5\n`,
      { mode: 0o600 },
    );
  const adminConfig = {
    host: "127.0.0.1",
    port: config.port,
    user: config.user,
    password: config.password,
    database: "postgres",
    connectionTimeoutMillis: 1500,
  };
  let ready = false;
  const probe = new pg.Client(adminConfig);
  try {
    await probe.connect();
    ready = true;
  } catch {
  } finally {
    await probe.end().catch(() => {});
  }
  if (!ready) {
    if (!existsSync(resolve(databaseDir, "PG_VERSION"))) {
      const database = new EmbeddedPostgres({
        databaseDir,
        user: config.user,
        password: config.password,
        port: config.port,
        persistent: true,
        authMethod: "scram-sha-256",
        initdbFlags: ["--encoding=UTF8", "--locale=C"],
        onLog: () => {},
        onError: (message) =>
          console.error(
            String(message).replaceAll(config.password, "[redacted]"),
          ),
      });
      await database.initialise();
    }
    // pg_ctl owns detachment and log redirection. The database outlives this
    // helper; no OS user, Windows service or global PostgreSQL install is used.
    await run(pgCtl, [
      "-D",
      databaseDir,
      "-l",
      resolve(dir, "postgres.log"),
      "-o",
      `-p ${config.port} -h 127.0.0.1`,
      "-w",
      "start",
    ]);
  }
  const admin = new pg.Client(adminConfig);
  await admin.connect();
  try {
    const found = await admin.query(
      "SELECT 1 FROM pg_database WHERE datname=$1",
      ["hsk_study"],
    );
    if (!found.rowCount) await admin.query("CREATE DATABASE hsk_study");
    const result = await admin.query(
      "SELECT current_setting('server_version') AS version",
    );
    console.log(
      `Real PostgreSQL ${result.rows[0].version} ready at 127.0.0.1:${config.port}; credentials saved in .env.local.`,
    );
  } finally {
    await admin.end();
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
