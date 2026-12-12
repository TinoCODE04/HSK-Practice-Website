import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createAppAuth } from "../lib/auth-config";
const require = createRequire(new URL("../package.json", import.meta.url));
const { chromium } = require("@playwright/test");
const { Pool } = require("pg");
if (
  !process.env.DATABASE_URL ||
  !["127.0.0.1", "localhost"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw new Error("Account browser QA requires the local database.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const base = "http://127.0.0.1:3000",
  suffix = randomBytes(6).toString("hex");
const mails: any[] = [],
  report: any = {
    checks: [],
    errors: [],
    viewports: ["1440x1000", "1280x720", "390x844"],
  };
let expectedSaveFailure = false;
const output = pathToFileURL(
  join(process.env.HSK_QA_DIR || tmpdir(), "hsk-account-qa") + sep,
);
await mkdir(output, { recursive: true });
const auth = createAppAuth(
  pool,
  { ...process.env, BETTER_AUTH_URL: base },
  async (mail) => {
    mails.push(mail);
  },
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
page.setDefaultTimeout(20000);
page.on("pageerror", (e: Error) => report.errors.push(e.message));
page.on("console", (m: any) => {
  if (
    m.type() === "error" &&
    !/Failed to load resource.*(?:400|401|403|409)/.test(m.text()) &&
    !(expectedSaveFailure && /503/.test(m.text()))
  )
    report.errors.push(m.text());
});
const check = (name: string) => {
  console.log("PASS", name);
  report.checks.push(name);
};
async function fit() {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "horizontal overflow",
  );
}
async function openAccountMenu() {
  const trigger = page.getByRole("button", {
    name: "打开账号菜单",
    exact: true,
  });
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
  return page.getByRole("dialog", { name: "账号菜单", exact: true });
}
async function logoutFromMenu() {
  const menu = await openAccountMenu();
  await menu.getByRole("button", { name: "退出登录", exact: true }).click();
}
try {
  await page.goto(`${base}/vocabulary`);
  await page.waitForURL(/\/login/);
  await page.getByRole("heading", { name: "Sign in" }).waitFor();
  await page
    .getByText("Connecting…", { exact: true })
    .waitFor({ state: "hidden" });
  await fit();
  await page.screenshot({
    path: fileURLToPath(new URL("desktop-login.png", output)),
    fullPage: true,
  });
  assert.equal(await page.locator(".auth-top, .auth-footer").count(), 0);
  const frame = await page.locator(".auth-frame").boundingBox();
  assert.ok(frame.x > 0 && frame.y > 0);
  assert.ok(frame.width <= 1040 && frame.width < 1440);
  assert.ok(frame.height < 1000);
  assert.equal(
    await page
      .locator(".auth-frame")
      .evaluate((el: Element) => getComputedStyle(el).borderRadius),
    "0px",
  );
  assert.equal(await page.getByLabel("Username", { exact: true }).count(), 1);
  assert.equal(await page.getByLabel("Email", { exact: true }).count(), 1);
  assert.equal(
    /[\u4e00-\u9fff]/.test(await page.locator(".auth-page").innerText()),
    false,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await page
      .locator(".auth-emblem-sheet")
      .evaluate((el: Element) => getComputedStyle(el).animationName),
    "none",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  check(
    "centered rectangular English login without header/footer; reduced motion works",
  );
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("heading", { name: "Create account" }).waitFor();
  await page.waitForTimeout(600);
  const meter = page.locator("#auth-password-strength");
  const meterLabel = meter.locator(".auth-strength-label");
  const meterPassword = page.getByLabel("Password", { exact: true });
  await meter.getByText("Not entered", { exact: true }).waitFor();
  assert.equal(
    await page.locator("#auth-password").getAttribute("aria-describedby"),
    "auth-password-strength",
  );
  const strengthRequests: string[] = [];
  const trackStrengthRequests = (request: any) =>
    strengthRequests.push(`${request.url()} ${request.postData() || ""}`);
  page.on("request", trackStrengthRequests);
  for (const [password, label, bars] of [
    ["1234567890", "Weak", 1],
    ["cobaltpeach", "Fair", 2],
    ["xR8!vP2@ab", "Strong", 3],
    ["gT9!kR4@pV7#nL2$", "Very strong", 4],
  ] as const) {
    await meterPassword.fill(password);
    await meterLabel.getByText(label, { exact: true }).waitFor();
    assert.equal(await meter.locator('[data-filled="true"]').count(), bars);
    if (label === "Weak" || label === "Very strong") {
      await page.screenshot({
        path: fileURLToPath(
          new URL(
            `desktop-password-${label === "Weak" ? "weak" : "strong"}.png`,
            output,
          ),
        ),
        fullPage: true,
      });
    }
    assert.ok(
      !strengthRequests.some((request) => request.includes(password)),
      "strength evaluation must not transmit the password",
    );
  }
  page.off("request", trackStrengthRequests);
  await meterPassword.fill("");
  await meterLabel.getByText("Not entered", { exact: true }).waitFor();
  assert.equal(await meter.locator('[data-filled="true"]').count(), 0);
  check(
    "password meter updates through all four levels locally and clears without stale feedback",
  );
  await fit();
  await page.screenshot({
    path: fileURLToPath(new URL("desktop-register.png", output)),
    fullPage: true,
  });
  check("desktop panels switch left/right without overflow");
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(600);
  await fit();
  const compact = await page.locator(".auth-frame").boundingBox();
  assert.ok(compact.y >= 20 && compact.y + compact.height <= 700);
  await page.screenshot({
    path: fileURLToPath(new URL("compact-register.png", output)),
    fullPage: true,
  });
  check(
    "rectangular registration card fits a 1280x720 desktop with background margins",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await meterPassword.fill("1234567890");
  await meterLabel.getByText("Weak", { exact: true }).waitFor();
  await fit();
  const mobileForm = await page.locator(".auth-form-side").boundingBox();
  assert.ok(mobileForm.x >= 16 && mobileForm.width < 390);
  for (const input of await page.locator(".auth-form input").all()) {
    const bounds = await input.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 390);
  }
  await page.screenshot({
    path: fileURLToPath(new URL("mobile-register.png", output)),
    fullPage: true,
  });
  await meterPassword.fill("");
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .first()
    .click();
  await page.getByRole("heading", { name: "Sign in" }).waitFor();
  assert.equal(
    await meter.count(),
    0,
    "existing-password login has no strength meter",
  );
  await page.screenshot({
    path: fileURLToPath(new URL("mobile-login.png", output)),
    fullPage: true,
  });
  check("mobile single-column tabs and form fit 390px viewport");
  // Use the real production auth factory and local PostgreSQL, with a capturing
  // mail transport. No Google or SMTP request is sent and no test mode ships.
  await context.route("**/api/account/config", (route: any) =>
    route.fulfill({ json: { email: true, google: false, configured: true } }),
  );
  await context.route("**/api/auth/**", async (route: any) => {
    const req = route.request(),
      headers = await req.allHeaders();
    headers["x-forwarded-for"] =
      `10.${parseInt(suffix.slice(0, 2), 16)}.${parseInt(suffix.slice(2, 4), 16)}.2`;
    const response = await auth.handler(
      new Request(req.url(), {
        method: req.method(),
        headers,
        ...(req.method() !== "GET" ? { body: req.postData() || "{}" } : {}),
      }),
    );
    await route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: await response.text(),
    });
  });
  await page.reload();
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  await page.getByLabel("Username", { exact: true }).fill(`qa_${suffix}`);
  await page
    .getByLabel("Email", { exact: true })
    .fill(`qa-browser-${suffix}@example.com`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Study-password-2468");
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("Study-password-2468");
  await page
    .getByRole("button", { name: "Show password", exact: true })
    .click();
  assert.equal(
    await page.locator("#auth-password").getAttribute("type"),
    "text",
  );
  await page
    .getByRole("button", { name: "Hide password", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .first()
    .click();
  await page
    .getByText("Check your inbox to verify your email, then sign in.", {
      exact: true,
    })
    .waitFor();
  assert.equal(mails.length, 1);
  await auth.handler(new Request(mails[0].url));
  check(
    "real email registration, password visibility and captured verification mail",
  );
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .first()
    .click();
  await page.getByLabel("Username", { exact: true }).fill("another_username");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Study-password-2468");
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .last()
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Incorrect username, email or password." })
    .waitFor();
  assert.match(page.url(), /\/login/);
  check(
    "incorrect username is rejected even with the correct email and password",
  );
  await page.getByLabel("Username", { exact: true }).fill(`QA_${suffix}`);
  await page
    .getByLabel("Email", { exact: true })
    .fill(`qa-browser-${suffix}@example.com`);
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .last()
    .click();
  await page.waitForURL(`${base}/vocabulary`);
  await page.getByTestId("word-cell").first().waitFor();
  await page.setViewportSize({ width: 1440, height: 1000 });
  const topbar = page.locator(".topbar");
  assert.equal(
    await topbar.getByRole("button", { name: "退出登录", exact: true }).count(),
    0,
  );
  assert.equal(
    await topbar.getByText(`qa_${suffix}`, { exact: true }).count(),
    0,
  );
  let accountMenu = await openAccountMenu();
  await accountMenu
    .getByText(`qa-browser-${suffix}@example.com`, { exact: true })
    .waitFor();
  assert.equal(
    await topbar
      .getByRole("button", { name: "打开账号菜单", exact: true })
      .evaluate((el: Element) => getComputedStyle(el).borderRadius),
    "50%",
  );
  await page.waitForTimeout(250);
  await page.screenshot({
    path: fileURLToPath(new URL("desktop-account-menu.png", output)),
    fullPage: false,
  });
  await page.keyboard.press("Escape");
  await accountMenu.waitFor({ state: "hidden" });
  assert.equal(
    await topbar
      .getByRole("button", { name: "打开账号菜单", exact: true })
      .evaluate((el: Element) => el === document.activeElement),
    true,
  );
  await page.keyboard.press("Enter");
  await accountMenu.waitFor();
  await accountMenu
    .getByRole("link", { name: "账号设置", exact: true })
    .click();
  await page.waitForURL(`${base}/settings#account`);
  await page.locator("#account").waitFor();
  for (const route of [
    "grammar",
    "idioms",
    "characters",
    "exams",
    "practice",
    "collections",
    "stats",
  ]) {
    await page.goto(`${base}/${route}`);
    await page
      .getByRole("button", { name: "打开账号菜单", exact: true })
      .waitFor();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  accountMenu = await openAccountMenu();
  await page.waitForTimeout(250);
  await fit();
  const accountBounds = await accountMenu.boundingBox();
  assert.ok(
    accountBounds.x >= 8 && accountBounds.x + accountBounds.width <= 382,
  );
  await page.screenshot({
    path: fileURLToPath(new URL("mobile-account-menu.png", output)),
    fullPage: false,
  });
  await accountMenu
    .getByRole("link", { name: "笔记与收藏", exact: true })
    .click();
  await page.waitForURL(`${base}/collections`);
  await page
    .getByRole("dialog", { name: "账号菜单", exact: true })
    .waitFor({ state: "hidden" });
  check(
    "account icon replaces header name/logout across modules; desktop/mobile popover, keyboard focus and navigation work",
  );
  await page.goto(`${base}/vocabulary`);
  await page.getByTestId("word-cell").first().waitFor();
  await page.getByTestId("word-cell").first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "已掌握", exact: true }).click();
  await dialog.getByRole("button", { name: "收藏", exact: true }).click();
  await dialog.getByRole("textbox").fill("账号笔记：每天坚持学习中文。");
  await dialog.getByRole("button", { name: "保存笔记", exact: true }).click();
  await dialog.getByText("已保存到当前账号", { exact: true }).waitFor();
  await page.waitForTimeout(1000);
  const snapshot = await context.request.get(`${base}/api/account/progress`);
  assert.equal(snapshot.status(), 200);
  const saved = await snapshot.json();
  assert.ok(
    Object.values(saved.document.records).some(
      (r: any) =>
        r.note === "账号笔记：每天坚持学习中文。" &&
        r.favorite &&
        r.mastery === "mastered",
    ),
  );
  check(
    "username, email and password login; mastery, favorite and note persist through real HTTP account API",
  );
  const oldRevision = await context.request.put(
    `${base}/api/account/progress`,
    {
      headers: { Origin: base },
      data: { ownerId: saved.userId, revision: 0, document: saved.document },
    },
  );
  assert.equal(oldRevision.status(), 409);
  const wrongOwner = await context.request.put(`${base}/api/account/progress`, {
    headers: { Origin: base },
    data: {
      ownerId: "another-user",
      revision: saved.revision,
      document: saved.document,
    },
  });
  assert.equal(wrongOwner.status(), 401);
  const csrf = await context.request.put(`${base}/api/account/progress`, {
    headers: { Origin: "https://evil.example" },
    data: saved,
  });
  assert.equal(csrf.status(), 403);
  check(
    "stale revisions, changed account identity and cross-origin writes are rejected",
  );
  await page.reload();
  await page.getByTestId("word-cell").first().waitFor();
  if (!(await page.getByRole("dialog").count()))
    await page.getByTestId("word-cell").first().click();
  await page.getByRole("dialog").getByRole("textbox").waitFor();
  assert.equal(
    await page.getByRole("dialog").getByRole("textbox").inputValue(),
    "账号笔记：每天坚持学习中文。",
  );
  const editor = page.getByRole("dialog").getByRole("textbox");
  await editor.fill("设备 A 尚未保存的文字");
  const remote = await (
    await context.request.get(`${base}/api/account/progress`)
  ).json();
  const noteId = Object.keys(remote.document.records).find(
    (id) => remote.document.records[id].note,
  )!;
  remote.document.records[noteId].note = "设备 B 的新笔记";
  assert.equal(
    (
      await context.request.put(`${base}/api/account/progress`, {
        headers: { Origin: base },
        data: {
          ownerId: remote.userId,
          revision: remote.revision,
          document: remote.document,
        },
      })
    ).status(),
    200,
  );
  const refreshed = page.waitForResponse(
    (r: any) =>
      r.url().endsWith("/api/account/progress") &&
      r.request().method() === "GET",
  );
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await refreshed;
  await page.waitForTimeout(150);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "保存笔记", exact: true })
    .click();
  await page
    .getByText(
      "这条笔记已在其他设备更新。请先复制当前输入，再重新读取账号记录后合并。",
      { exact: true },
    )
    .waitFor();
  assert.equal(await editor.inputValue(), "设备 A 尚未保存的文字");
  assert.equal(
    (await (await context.request.get(`${base}/api/account/progress`)).json())
      .document.records[noteId].note,
    "设备 B 的新笔记",
  );
  check(
    "dirty editor retains its true baseline after background refresh and rejects remote overwrite",
  );
  await editor.fill("设备 B 的新笔记");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  let release!: () => void, captured!: () => void;
  const capturedPromise = new Promise<void>((r) => {
    captured = r;
  });
  const holdPromise = new Promise<void>((r) => {
    release = r;
  });
  let hold = true;
  const delayRead = async (route: any) => {
    if (hold && route.request().method() === "GET") {
      hold = false;
      const response = await route.fetch();
      captured();
      await holdPromise;
      await route.fulfill({ response });
    } else await route.continue();
  };
  await context.route("**/api/account/progress", delayRead);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await capturedPromise;
  const changed = page.waitForResponse(
    (r: any) =>
      r.url().endsWith("/api/account/progress") &&
      r.request().method() === "PUT",
  );
  await page
    .getByTestId("word-cell")
    .first()
    .getByRole("button", { name: "取消收藏", exact: true })
    .click();
  await changed;
  release();
  await page.waitForTimeout(300);
  await page
    .getByTestId("word-cell")
    .first()
    .getByRole("button", { name: "收藏", exact: true })
    .waitFor();
  await context.unroute("**/api/account/progress", delayRead);
  check("a delayed old GET cannot roll back a successfully saved favorite");
  await page.goto(`${base}/writing`);
  const composition = page.getByRole("textbox", {
    name: "作文正文",
    exact: true,
  });
  await composition.waitFor();
  await fit();
  const failSave = (route: any) =>
    route.request().method() === "PUT"
      ? route.fulfill({ status: 503, json: { error: "测试网络中断" } })
      : route.continue();
  await context.route("**/api/account/progress", failSave);
  expectedSaveFailure = true;
  await composition.fill("离开前最后输入的作文，应该先保存再退出。");
  await logoutFromMenu();
  await page
    .getByText("还有内容未保存，已取消退出。请保存成功后再试。", {
      exact: true,
    })
    .waitFor();
  assert.equal(new URL(page.url()).pathname, "/writing");
  assert.equal(
    await composition.inputValue(),
    "离开前最后输入的作文，应该先保存再退出。",
  );
  assert.equal(
    (await context.request.get(`${base}/api/account/progress`)).status(),
    200,
  );
  // Failed text must also survive a client-side route change before logout.
  const writingNote = page.getByRole("textbox", {
    name: "个人笔记",
    exact: true,
  });
  await writingNote.fill("切换页面后仍需保存的笔记");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("link", { name: "设置与备份", exact: true }).click();
  await page.waitForURL(`${base}/settings`);
  await logoutFromMenu();
  await page
    .getByText("还有内容未保存，已取消退出。请保存成功后再试。", {
      exact: true,
    })
    .waitFor();
  assert.equal(new URL(page.url()).pathname, "/settings");
  await context.unroute("**/api/account/progress", failSave);
  expectedSaveFailure = false;
  await page.getByRole("link", { name: "写作", exact: true }).click();
  await page.waitForURL(`${base}/writing`);
  await page.getByRole("textbox", { name: "作文正文", exact: true }).waitFor();
  assert.equal(
    await page
      .getByRole("textbox", { name: "作文正文", exact: true })
      .inputValue(),
    "离开前最后输入的作文，应该先保存再退出。",
  );
  assert.equal(
    await page
      .getByRole("textbox", { name: "个人笔记", exact: true })
      .inputValue(),
    "切换页面后仍需保存的笔记",
  );
  await logoutFromMenu();
  await page.waitForURL(`${base}/login`);
  const draftRows = await pool.query(
    "SELECT document FROM hsk_learning_progress WHERE user_id=$1",
    [saved.userId],
  );
  assert.ok(
    Object.values(draftRows.rows[0].document.drafts).some(
      (d: any) => d.text === "离开前最后输入的作文，应该先保存再退出。",
    ),
  );
  assert.ok(
    Object.values(draftRows.rows[0].document.records).some(
      (r: any) => r.note === "切换页面后仍需保存的笔记",
    ),
  );
  check(
    "failed notes and writing survive route changes and are flushed before logout",
  );
  check(
    "logout flushes writing before debounce; failed save cancels logout and retains input",
  );
  assert.equal(
    (await context.request.get(`${base}/api/account/progress`)).status(),
    401,
  );
  assert.equal(
    (await context.request.get(`${base}/api/catalog?type=summary`)).status(),
    401,
  );
  check(
    "reload restores progress; logout revokes session and private APIs reject access",
  );
  const second = await browser.newContext();
  const blank = await second.newPage();
  await blank.goto(`${base}/collections`);
  await blank.waitForURL(/\/login/);
  assert.equal(
    await blank
      .getByText("账号笔记：每天坚持学习中文。", { exact: true })
      .count(),
    0,
  );
  await second.close();
  check(
    "a separate browser starts unauthenticated and sees no private records",
  );
  assert.deepEqual(report.errors, []);
} catch (error) {
  await page.screenshot({
    path: fileURLToPath(new URL("failure.png", output)),
    fullPage: true,
  });
  console.log((await page.locator("body").innerText()).slice(-3500));
  throw error;
} finally {
  await writeFile(
    new URL("report.json", output),
    JSON.stringify(report, null, 2),
  );
  await context.close();
  await browser.close();
  await pool.query("DELETE FROM hsk_user WHERE email=$1", [
    `qa-browser-${suffix}@example.com`,
  ]);
  await pool.end();
}
