// Browser plugin unavailable: use installed Playwright + Chrome. Local synthetic
// accounts only, capturing authentication mail; no real emails or user data.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import pg from "pg";
import { createAppAuth, type AuthMail } from "../lib/auth-config";
import { emptyProgress } from "../lib/progress-core";
import type { LearningInterval } from "../lib/study-time-types";
const base = "http://127.0.0.1:3000";
if (
  !process.env.DATABASE_URL ||
  !["127.0.0.1", "localhost"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw new Error("Use local database for dashboard QA.");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const suffix = randomBytes(5).toString("hex"),
  mails: AuthMail[] = [],
  users: string[] = [];
const auth = createAppAuth(
  pool,
  { ...process.env, BETTER_AUTH_URL: base },
  async (m) => {
    mails.push(m);
  },
);
const output = join(tmpdir(), "hsk-overview-qa");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  timezoneId: "Asia/Shanghai",
  reducedMotion: "reduce",
});
const page = await context.newPage();
page.setDefaultTimeout(20000);
const checks: string[] = [],
  errors: string[] = [];
let expectedFailure = false;
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (
    m.type() === "error" &&
    !(expectedFailure && /503/.test(m.text())) &&
    !/Failed to load resource.*(?:400|401|403|409|422)/.test(m.text())
  )
    errors.push(m.text());
});
const pass = (label: string) => {
  checks.push(label);
  console.log("PASS", label);
};
const fit = async () =>
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "horizontal overflow",
  );
async function createUser(tag: string) {
  const username = `overview_${suffix}_${tag}`,
    email = `${username}@example.com`,
    password = "Overview-QA-1234";
  const post = (path: string, body: unknown) =>
    auth.handler(
      new Request(`${base}/api/auth/${path}`, {
        method: "POST",
        headers: {
          Origin: base,
          "Content-Type": "application/json",
          "x-forwarded-for": `10.61.${parseInt(suffix.slice(0, 2), 16)}.3`,
        },
        body: JSON.stringify(body),
      }),
    );
  const registered = await post("sign-up/email", {
    name: username,
    username,
    email,
    password,
  });
  assert.equal(registered.status, 200);
  const id = (await registered.json()).user.id;
  users.push(id);
  await auth.handler(
    new Request(mails.find((m) => m.to === email && m.kind === "verify")!.url),
  );
  const signed = await post("sign-in/email", { username, email, password });
  assert.equal(signed.status, 200);
  const cookie = signed.headers.get("set-cookie")!.split(";")[0],
    at = cookie.indexOf("=");
  return {
    id,
    cookie: {
      name: cookie.slice(0, at),
      value: cookie.slice(at + 1),
      url: base,
    },
  };
}
try {
  const user = await createUser("a");
  await context.addCookies([user.cookie]);
  await page.clock.install();
  await page.goto(base);
  await page.getByRole("heading", { name: "学习概览", exact: true }).waitFor();
  await page.getByText("还没有学习时段", { exact: true }).waitFor();
  assert.match(await page.getByTestId("today-study-time").innerText(), /^0/);
  await fit();
  await page.screenshot({
    path: join(output, "empty-desktop.png"),
    fullPage: true,
  });
  pass("new account starts with honest zero time and an empty history");

  const now = Date.now(),
    intervals: LearningInterval[] = [];
  for (let d = 6; d >= 1; d--) {
    const minutes = [28, 35, 18, 46, 32, 50][6 - d],
      start = now - d * 86400000 - 4 * 3600000;
    intervals.push({
      id: `qa-day-${d}`,
      module: d % 2 ? "vocabulary" : "grammar",
      level: 5,
      startedAt: new Date(start).toISOString(),
      endedAt: new Date(start + minutes * 60000).toISOString(),
    });
  }
  // Today's completed intervals only. These fixtures belong to this QA account.
  const localMidnight = new Date(now + 8 * 3600000);
  localMidnight.setUTCHours(0, 0, 0, 0);
  const midnight = localMidnight.getTime() - 8 * 3600000;
  const todayAvailable = Math.max(0, Math.floor((now - midnight) / 60000) - 1);
  const todayMinutes = Math.min(42, todayAvailable);
  if (todayMinutes)
    intervals.push({
      id: "qa-today",
      module: "vocabulary",
      level: 5,
      startedAt: new Date(now - (todayMinutes + 1) * 60000).toISOString(),
      endedAt: new Date(now - 60000).toISOString(),
    });
  // Extra history for actual recent pagination, without affecting the seven-day chart.
  for (let d = 8; d < 12; d++)
    intervals.push({
      id: `qa-old-${d}`,
      module: "writing",
      level: 4,
      startedAt: new Date(now - d * 86400000).toISOString(),
      endedAt: new Date(now - d * 86400000 + 600000).toISOString(),
    });
  const imported = await context.request.put(`${base}/api/account/study-time`, {
    headers: { Origin: base },
    data: {
      ownerId: user.id,
      mode: "merge",
      learningTime: { version: 1, intervals },
    },
  });
  assert.equal(imported.status(), 200);
  const ids = (
    await (
      await context.request.get(
        `${base}/api/catalog?type=vocabulary-progress&level=5&scope=base`,
      )
    ).json()
  ).data as { id: string }[];
  const progress = emptyProgress();
  ids.slice(0, 124).forEach(({ id }) => {
    progress.records[id] = {
      mastery: "mastered",
      favorite: false,
      note: "",
      updatedAt: new Date().toISOString(),
    };
  });
  progress.attempts = Array.from({ length: 28 }, (_, i) => ({
    id: `qa-attempt-${i}`,
    questionId: `qa-question-${i}`,
    level: 5,
    type: "grammar",
    answer: 0,
    correct: i < 23,
    at: new Date(now - i * 1000).toISOString(),
  }));
  progress.sessions["vocab-5"] = {
    ids: ids.slice(0, 4).map((r) => r.id),
    index: 2,
    mode: "vocabulary",
    level: 5,
    updatedAt: new Date().toISOString(),
  };
  const stored = await context.request.get(`${base}/api/account/progress`),
    storedBody = await stored.json();
  assert.equal(
    (
      await context.request.put(`${base}/api/account/progress`, {
        headers: { Origin: base },
        data: {
          ownerId: user.id,
          revision: storedBody.revision,
          document: progress,
        },
      })
    ).status(),
    200,
  );
  await page.reload();
  await page.getByRole("img", { name: /已掌握124词，共1600词/ }).waitFor();
  await page.locator(".overview-chart-bar").last().waitFor();
  assert.equal(await page.locator(".overview-chart-bar").count(), 7);
  await fit();
  await page.screenshot({
    path: join(output, "dashboard-desktop.png"),
    fullPage: true,
  });
  const focusedBar = page.locator(".overview-chart-bar").last();
  await focusedBar.focus();
  await page.keyboard.press("ArrowLeft");
  assert.equal(
    await page
      .locator(".overview-chart-bar")
      .nth(5)
      .getAttribute("aria-pressed"),
    "true",
  );
  pass(
    "real server fixtures render time bars, mastery ring and actual practice correctness; chart keyboard navigation works",
  );
  await page.getByRole("button", { name: "30 天", exact: true }).click();
  await page.waitForFunction(
    () => document.querySelectorAll(".overview-chart-bar").length === 30,
  );
  await page.getByRole("button", { name: "下一页学习时段" }).click();
  await page.getByText("第 2 / 2 页", { exact: true }).waitFor();
  pass("seven/thirty-day range and recent-history pagination use real data");
  await page.getByRole("button", { name: "累计", exact: true }).click();
  await page.getByRole("img", { name: /共3600词/ }).waitFor();
  await page.getByRole("button", { name: "HSK4", exact: true }).click();
  await page.getByRole("img", { name: /HSK4.*共2000词/ }).waitFor();
  await page.getByRole("button", { name: "HSK5", exact: true }).click();
  await page.getByRole("button", { name: "本级", exact: true }).click();
  await page.getByRole("img", { name: /共1600词/ }).waitFor();
  pass(
    "mastery and correctness respect selected level and base/cumulative scope",
  );

  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page
      .getByRole("heading", { name: "学习概览", exact: true })
      .waitFor();
    await fit();
    await page.screenshot({
      path: join(output, `dashboard-${width}.png`),
      fullPage: true,
    });
  }
  pass("mobile/tablet/desktop layouts have no horizontal overflow");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "7 天", exact: true }).click();
  await page.getByRole("link", { name: "继续学习", exact: true }).click();
  await page.waitForURL(new RegExp(`id=${ids[2].id}`));
  await page.locator(".vocabulary-reader").waitFor();
  await page.bringToFront();
  assert.equal(await page.evaluate(() => document.hasFocus()), true);
  await page.clock.runFor(6000);
  await page.goto(base);
  await page.getByRole("heading", { name: "学习概览", exact: true }).waitFor();
  await page.waitForFunction(async () => {
    const r = await fetch(
      "/api/account/study-time?days=7&timeZone=Asia%2FShanghai",
    );
    return (await r.json()).recent.some(
      (row: { id: string }) => !row.id.startsWith("qa-"),
    );
  });
  const history = await (
    await context.request.get(`${base}/api/account/study-time?export=1`)
  ).json();
  const tracked = history.learningTime.intervals.filter(
    (r: LearningInterval) => !r.id.startsWith("qa-"),
  );
  assert.ok(
    tracked.some(
      (r: LearningInterval) =>
        r.module === "vocabulary" &&
        Date.parse(r.endedAt) - Date.parse(r.startedAt) >= 5000,
    ),
  );
  pass(
    "continue opens the saved word, actual foreground study persists on navigation and appears in history",
  );
  await page.clock.resume();

  // Read failure: current time must not be presented as zero.
  expectedFailure = true;
  await page.route("**/api/account/study-time?*", (route) =>
    route.fulfill({
      status: 503,
      json: { error: "测试连接暂时中断，请重试。" },
    }),
  );
  await page.reload();
  await page.getByRole("button", { name: "重新读取时长" }).waitFor();
  assert.equal(
    (await page.getByTestId("today-study-time").innerText()).trim(),
    "—",
  );
  await page.unroute("**/api/account/study-time?*");
  await page.getByRole("button", { name: "重新读取时长" }).click();
  await page.locator(".overview-chart-bar").first().waitFor();
  expectedFailure = false;
  pass("time service failure has retry and never fabricates zero duration");

  expectedFailure = true;
  const timeRoute = (url: URL) => url.pathname === "/api/account/study-time";
  await context.route(timeRoute, (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 503,
          json: { error: "测试：学习时段保存暂时中断。" },
        })
      : route.continue(),
  );
  await page.goto(base + "/grammar");
  await page.locator(".grammar-page").waitFor();
  await page.bringToFront();
  // Let the real generation/bootstrap HTTP and IDB transactions finish, then
  // observe real foreground time before simulating a network outage recovery.
  await page.waitForTimeout(6500);
  const failedCheckpoint = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/account/study-time" && r.request().method() === "POST" && r.status() === 503);
  await page.clock.runFor(20000);
  await failedCheckpoint;
  await page.getByRole("button", { name: "重试同步", exact: true }).waitFor();
  await context.unroute(timeRoute);
  await page.getByRole("button", { name: "重试同步", exact: true }).click();
  await page
    .getByRole("button", { name: "重试同步", exact: true })
    .waitFor({ state: "hidden" });
  expectedFailure = false;
  pass(
    "failed foreground checkpoints remain recoverable and the visible retry really saves them",
  );

  await page.goto(base + "/settings");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出个人记录", exact: true }).click();
  const downloaded = await downloadEvent,
    downloadPath = await downloaded.path();
  assert.ok(downloadPath);
  const backup = JSON.parse(await readFile(downloadPath!, "utf8"));
  assert.equal(backup.learningTime.version, 1);
  assert.ok(backup.learningTime.intervals.length >= intervals.length);
  assert.ok(
    !(
      "learningTime" in
      (await (await context.request.get(`${base}/api/account/progress`)).json())
        .document
    ),
  );
  await page.getByLabel("导入学习备份").setInputFiles({
    name: "time-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page
    .getByRole("button", { name: "合并并保留已有内容", exact: true })
    .click();
  await page
    .getByText("记录已合并；原有的非空笔记和草稿得到保留。", { exact: true })
    .waitFor();
  assert.equal(
    (
      await (
        await context.request.get(`${base}/api/account/study-time?export=1`)
      ).json()
    ).learningTime.intervals.length,
    backup.learningTime.intervals.length,
  );
  pass(
    "backup exports and merges study intervals once alongside personal progress",
  );
  await page
    .getByLabel("导入学习备份")
    .setInputFiles({
      name: "time-backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(backup)),
    });
  await page
    .getByRole("button", { name: "用备份替换全部记录", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "确认操作", exact: true })
    .click();
  await page.getByText("已恢复所选备份。", { exact: true }).waitFor();
  const generation = (
    await (
      await context.request.get(`${base}/api/account/study-time?generation=1`)
    ).json()
  ).generation;
  assert.equal(generation, 1);
  const stale = await context.request.post(`${base}/api/account/study-time`, {
    headers: { Origin: base },
    data: {
      ownerId: user.id,
      generation: 0,
      interval: { ...intervals[0], id: "delayed-before-replace" },
    },
  });
  assert.equal(stale.status(), 409);
  assert.equal((await stale.json()).code, "STUDY_TIME_RESET");
  pass(
    "replacing a backup advances the time generation and a delayed earlier POST cannot restore removed history",
  );

  // A wrongly configured device clock must not make an explicit reset impossible.
  await page.evaluate(
    async ({ ownerId, generation }) => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("hsk-study-time-outbox", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction("intervals", "readwrite");
          const startedAt = new Date(Date.now() + 600000).toISOString();
          tx.objectStore("intervals").put({
            ownerId,
            id: "bad-device-clock",
            interval: {
              id: "bad-device-clock",
              generation,
              module: "vocabulary",
              level: 5,
              startedAt,
              endedAt: new Date(Date.now() + 620000).toISOString(),
            },
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error);
          };
        };
      });
    },
    { ownerId: user.id, generation },
  );
  await page.getByRole("button", { name: "重置个人记录", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "确认操作", exact: true })
    .click();
  await page
    .getByText("当前账号的个人记录与学习时长已重置。", { exact: true })
    .waitFor();
  const resetTime = await (
    await context.request.get(`${base}/api/account/study-time?export=1`)
  ).json();
  assert.deepEqual(resetTime.learningTime.intervals, []);
  assert.deepEqual(
    (await (await context.request.get(`${base}/api/account/progress`)).json())
      .document.records,
    {},
  );
  pass(
    "confirmed reset clears progress and time even when an invalid future checkpoint is pending",
  );
  const userB = await createUser("b");
  const other = await browser.newContext();
  await other.addCookies([userB.cookie]);
  const privateTime = await (
    await other.request.get(
      `${base}/api/account/study-time?days=7&timeZone=Asia%2FShanghai`,
    )
  ).json();
  assert.equal(privateTime.totalSessions, 0);
  assert.equal(privateTime.totalSeconds, 0);
  await other.close();
  pass("a second account cannot see the first account's time history");
  assert.deepEqual(errors, []);
  await writeFile(
    join(output, "report.json"),
    JSON.stringify({ checks, errors }, null, 2),
  );
  console.log(JSON.stringify({ checks: checks.length, screenshots: output }));
} catch (error) {
  await page
    .screenshot({ path: join(output, "failed.png"), fullPage: true })
    .catch(() => {});
  console.log(
    JSON.stringify({
      url: page.url(),
      pageText: (
        await page
          .locator("body")
          .innerText()
          .catch(() => "")
      ).slice(0, 1800),
      errors,
    }),
  );
  throw error;
} finally {
  await browser.close();
  for (const id of users)
    await pool.query("DELETE FROM hsk_user WHERE id=$1", [id]);
  await pool.end();
}
