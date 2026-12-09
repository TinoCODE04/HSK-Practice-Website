import test from "node:test";
import assert from "node:assert/strict";
import { cloudConfig, redactCloudError } from "../scripts/cloud-db-config.mjs";
test("cloud initialization refuses local addresses and uses a separate direct URL without changing app configuration", () => {
  assert.throws(() => cloudConfig({}), /DATABASE_URL/);
  for (const host of ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"])
    assert.throws(
      () =>
        cloudConfig({
          DATABASE_URL: `postgresql://user:pass@${host}/db?sslmode=require`,
        }),
      /本机/,
    );
  const app =
      "postgresql://user:secret@db-pooler.example.com/hsk?sslmode=require",
    direct = "postgresql://user:secret@db.example.com/hsk?sslmode=require";
  const env = { DATABASE_URL: app, DATABASE_DIRECT_URL: direct };
  assert.equal(cloudConfig(env).importUrl, direct);
  assert.equal(env.DATABASE_URL, app);
  assert.throws(
    () => cloudConfig({ DATABASE_URL: app.replace("require", "disable") }),
    /TLS/,
  );
});
test("cloud tool output never prints a full database URL or its password", () => {
  const url = "postgresql://u:s%40cret@db.example.com/hsk?sslmode=require";
  const output = redactCloudError(
    `Failure ${url}, password s@cret, encoded s%40cret`,
    [url],
  );
  assert.ok(
    !output.includes(url) &&
      !output.includes("s@cret") &&
      !output.includes("s%40cret"),
  );
});
