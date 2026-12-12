// Browser plugin not available: use the project's existing Playwright + Chrome.
// Synthetic local accounts and a capturing auth mail transport; no real email.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import pg from "pg";
import sharp from "sharp";
import { del, get as getBlob } from "@vercel/blob";
import { avatarPath } from "../lib/avatar-storage";
import { createAppAuth, type AuthMail } from "../lib/auth-config";
const base = "http://127.0.0.1:3000",
  suffix = randomBytes(5).toString("hex"),
  name = `profileqa_${suffix}`,
  changed = `changed_${suffix}`;
const email = `profileqa-${suffix}@example.com`,
  nextEmail = `profileqa-${suffix}-new@example.com`,
  password = "Profile-browser-1234",
  nextPassword = "Profile-changed-5678";
if (
  !process.env.DATABASE_URL ||
  !["localhost", "127.0.0.1"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw new Error("Use local database for profile browser QA.");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL }),
  mails: AuthMail[] = [];
const auth = createAppAuth(
  pool,
  { ...process.env, BETTER_AUTH_URL: base },
  async (m) => {
    mails.push(m);
  },
);
const direct = (path: string, body: unknown) =>
  auth.handler(
    new Request(base + "/api/auth/" + path, {
      method: "POST",
      headers: {
        Origin: base,
        "Content-Type": "application/json",
        "x-forwarded-for": `10.52.${parseInt(suffix.slice(0, 2), 16)}.5`,
      },
      body: JSON.stringify(body),
    }),
  );
const output = join(tmpdir(), "hsk-profile-qa");
await mkdir(output, { recursive: true });
const report: { checks: string[]; errors: string[] } = {
  checks: [],
  errors: [],
};
const check = (label: string) => {
  report.checks.push(label);
  console.log("PASS", label);
};
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  }),
  page = await context.newPage();
page.setDefaultTimeout(20000);
page.on("pageerror", (e) => report.errors.push(e.message));
page.on("console", (m) => {
  if (
    m.type() === "error" &&
    !/Failed to load resource.*(?:400|401|403|409|413|415|422)/.test(m.text())
  )
    report.errors.push(m.text());
});
let userId = "";
const session = async () => {
  const r = await context.request.get(base + "/api/auth/get-session");
  return r.json();
};
const cookie = async () =>
  (await context.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
async function fit() {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "horizontal overflow",
  );
}
try {
  const registration = await direct("sign-up/email", {
    name,
    username: name,
    email,
    password,
  });
  assert.equal(registration.status, 200);
  userId = (await registration.json()).user.id;
  await auth.handler(new Request(mails.find((m) => m.to === email)!.url));
  await context.route("**/api/account/config", (r) =>
    r.fulfill({ json: { email: true, google: false, configured: true } }),
  );
  await context.route("**/api/auth/**", async (route) => {
    const request = route.request(),
      headers = await request.allHeaders();
    headers["x-forwarded-for"] = `10.52.${parseInt(suffix.slice(0, 2), 16)}.6`;
    const response = await auth.handler(
      new Request(request.url(), {
        method: request.method(),
        headers,
        ...(request.method() !== "GET"
          ? { body: request.postData() || "{}" }
          : {}),
      }),
    );
    await route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: await response.text(),
    });
  });
  await page.goto(base + "/account");
  await page.waitForURL(/\/login/);
  await page
    .getByText("Connecting…", { exact: true })
    .waitFor({ state: "hidden" });
  await page.getByLabel("Username", { exact: true }).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  const signedIn = page.waitForResponse((r) =>
    r.url().endsWith("/api/auth/sign-in/email"),
  );
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .last()
    .click();
  assert.equal((await signedIn).status(), 200);
  await page.waitForURL(base + "/account");
  await page.getByRole("heading", { name: "个人资料", exact: true }).waitFor();
  await fit();
  assert.equal(await page.getByText("云端已同步", { exact: true }).count(), 0);
  const linkedId = `profile-google-${suffix}`;
  await pool.query(
    'INSERT INTO hsk_account(id,"accountId","providerId","userId","createdAt","updatedAt") VALUES($1,$1,$2,$3,now(),now())',
    [linkedId, "google", userId],
  );
  await page.reload();
  await page.getByRole("button", { name: "解除绑定", exact: true }).click();
  let unlinkDialog = page.getByRole("dialog", {
    name: "解除 Google 绑定？",
    exact: true,
  });
  await unlinkDialog.getByRole("button", { name: "取消", exact: true }).click();
  assert.equal(
    (await pool.query("SELECT 1 FROM hsk_account WHERE id=$1", [linkedId]))
      .rowCount,
    1,
  );
  await page.getByRole("button", { name: "解除绑定", exact: true }).click();
  await unlinkDialog
    .getByLabel("当前 HSK 账号密码", { exact: true })
    .fill("wrong-password");
  await unlinkDialog
    .getByRole("button", { name: "确认解除绑定", exact: true })
    .click();
  await unlinkDialog
    .getByText("当前密码不正确，请检查后重试。", { exact: true })
    .waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  const unlinkBounds = await unlinkDialog.boundingBox();
  assert.ok(
    unlinkBounds &&
      unlinkBounds.x >= 0 &&
      unlinkBounds.x + unlinkBounds.width <= 390,
  );
  await page.screenshot({
    path: join(output, "mobile-google-unlink.png"),
    fullPage: true,
  });
  await unlinkDialog
    .getByLabel("当前 HSK 账号密码", { exact: true })
    .fill(password);
  await unlinkDialog
    .getByRole("button", { name: "确认解除绑定", exact: true })
    .click();
  await page
    .getByText(
      "已解除 Google 绑定。请使用用户名、邮箱和 HSK 账号密码登录，学习记录继续保留。",
      { exact: true },
    )
    .waitFor();
  assert.equal(
    (await pool.query("SELECT 1 FROM hsk_account WHERE id=$1", [linkedId]))
      .rowCount,
    0,
  );
  assert.equal((await session()).user.id, userId);
  await page.setViewportSize({ width: 1440, height: 1000 });
  check(
    "Google unlink confirmation supports cancel, wrong-password retry and mobile layout while preserving the signed-in account",
  );
  // Interactions below use the actual profile forms and real local avatar API.
  await page
    .getByRole("textbox", { name: "用户名", exact: true })
    .fill(changed);
  const renamed = page.waitForResponse((r) =>
    r.url().endsWith("/api/auth/update-user"),
  );
  await page.getByRole("button", { name: "保存用户名", exact: true }).click();
  assert.equal((await renamed).status(), 200);
  await page.waitForTimeout(400);
  assert.equal((await session()).user.username, changed);
  check("username update persists with the same account ID");
  const image = await sharp({
    create: { width: 1800, height: 1800, channels: 3, background: "#176344" },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();
  assert.ok(image.length > 9 * 1024 * 1024 && image.length < 10 * 1024 * 1024);
  await page.locator('input[type="file"]').setInputFiles({
    name: "too-large.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
  });
  await page
    .getByText("图片不能超过 10 MB，请压缩后重试。", { exact: true })
    .waitFor();
  await page.locator('input[type="file"]').setInputFiles({
    name: "portrait.png",
    mimeType: "image/png",
    buffer: image,
  });
  const uploaded = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/account/avatar") &&
      r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "保存头像", exact: true }).click();
  const avatarResponse = await uploaded;
  assert.equal(avatarResponse.status(), 200, await avatarResponse.text());
  assert.ok(
    avatarResponse.request().postDataBuffer()!.length < 96 * 1024,
    "only the thumbnail should leave the browser",
  );
  await page.waitForTimeout(500);
  const savedImage = (await session()).user.image;
  assert.ok(savedImage?.startsWith("/api/account/avatar?v="));
  const savedObject = (
    await pool.query(
      "SELECT pathname,original_name,retained FROM hsk_avatar_cleanup WHERE user_id=$1 AND version=$2",
      [userId, savedImage.slice(22)],
    )
  ).rows[0];
  assert.ok(savedObject.pathname.startsWith(`avatars/${changed}--`));
  assert.ok(
    savedObject.pathname.endsWith(`/portrait--${savedImage.slice(22)}.jpg`),
  );
  assert.equal(savedObject.original_name, "portrait.png");
  assert.equal(savedObject.retained, true);
  const privateImage = await context.request.get(base + savedImage);
  assert.equal(privateImage.status(), 200);
  assert.match(privateImage.headers()["cache-control"], /no-store/);
  const avatarBytes = await privateImage.body();
  const avatarMetadata = await sharp(avatarBytes).metadata();
  assert.equal(avatarMetadata.width, 256);
  assert.equal(avatarMetadata.height, 256);
  const avatarAnonymous = await browser.newContext();
  assert.equal(
    (await avatarAnonymous.request.get(base + savedImage)).status(),
    401,
  );
  await avatarAnonymous.close();
  await page.locator('input[type="file"]').setInputFiles({
    name: "replacement.png",
    mimeType: "image/png",
    buffer: image,
  });
  const replaced = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/account/avatar") &&
      r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "保存头像", exact: true }).click();
  assert.equal((await replaced).status(), 200);
  assert.equal((await context.request.get(base + savedImage)).status(), 404);
  const historical = await getBlob(savedObject.pathname, { access: "private" });
  assert.equal(historical?.statusCode, 200);
  if (historical?.statusCode === 200) await historical.stream.cancel();
  assert.equal(
    (
      await pool.query(
        "SELECT count(*)::int AS count FROM hsk_avatar_cleanup WHERE user_id=$1 AND retained=true",
        [userId],
      )
    ).rows[0].count,
    2,
  );
  check(
    "readable account/source names are persisted; replacement retains both private thumbnails and invalidates the old display URL",
  );
  await page.reload();
  await page.getByRole("heading", { name: "个人资料", exact: true }).waitFor();
  assert.equal((await session()).user.id, userId);
  assert.ok((await session()).user.image);
  await page.waitForFunction(() => {
    const image = document.querySelector<HTMLImageElement>(
      ".profile-edit-avatar > img",
    );
    return image?.complete && image.naturalWidth === 256;
  });
  check(
    "near-10 MB original becomes a private 256px Blob thumbnail; account reference survives reload and anonymous reads fail",
  );
  await page.screenshot({
    path: join(output, "desktop-profile.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await fit();
  await page.screenshot({
    path: join(output, "mobile-profile.png"),
    fullPage: true,
  });
  check("profile page fits desktop and mobile and has no routine sync label");
  await page.getByLabel("新邮箱", { exact: true }).fill(nextEmail);
  const requested = page.waitForResponse((r) =>
    r.url().endsWith("/api/auth/change-email"),
  );
  await page
    .getByRole("button", { name: "发送更换确认邮件", exact: true })
    .click();
  assert.equal((await requested).status(), 200);
  assert.equal((await session()).user.email, email);
  const confirmation = mails.find((m) => m.kind === "email-change")!;
  assert.ok(confirmation);
  await auth.handler(
    new Request(confirmation.url, { headers: { Cookie: await cookie() } }),
  );
  assert.equal((await session()).user.email, email);
  const newVerification = mails.find((m) => m.to === nextEmail)!;
  assert.ok(newVerification);
  await auth.handler(
    new Request(newVerification.url, { headers: { Cookie: await cookie() } }),
  );
  await page.reload();
  await page.getByRole("heading", { name: "个人资料", exact: true }).waitFor();
  assert.equal((await session()).user.email, nextEmail);
  check(
    "email change is submitted through UI and waits for old/new mailbox confirmation",
  );
  await page.getByLabel("当前密码", { exact: true }).fill("incorrect-password");
  await page.getByLabel("新密码", { exact: true }).fill(nextPassword);
  await page.getByLabel("确认新密码", { exact: true }).fill(nextPassword);
  const failed = page.waitForResponse((r) =>
    r.url().endsWith("/api/auth/change-password"),
  );
  await page.getByRole("button", { name: "更新密码", exact: true }).click();
  assert.equal((await failed).status(), 400);
  assert.equal(
    await page.getByLabel("新密码", { exact: true }).inputValue(),
    nextPassword,
  );
  await page.getByLabel("当前密码", { exact: true }).fill(password);
  const success = page.waitForResponse((r) =>
    r.url().endsWith("/api/auth/change-password"),
  );
  await page.getByRole("button", { name: "更新密码", exact: true }).click();
  assert.equal((await success).status(), 200);
  check(
    "password form rejects incorrect current password, preserves input and accepts verified change",
  );
  await page.getByRole("button", { name: "打开账号菜单", exact: true }).click();
  await page.getByRole("button", { name: "退出登录", exact: true }).click();
  await page.waitForURL(base + "/login");
  await page.getByLabel("Username", { exact: true }).fill(changed);
  await page.getByLabel("Email", { exact: true }).fill(nextEmail);
  await page.getByLabel("Password", { exact: true }).fill(nextPassword);
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .last()
    .click();
  await page.waitForURL(base + "/");
  await page.goto(base + "/account");
  await page.getByRole("heading", { name: "个人资料", exact: true }).waitFor();
  assert.equal((await session()).user.id, userId);
  const removed = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/account/avatar") &&
      r.request().method() === "DELETE",
  );
  await page.getByRole("button", { name: "移除头像", exact: true }).click();
  assert.equal((await removed).status(), 200);
  assert.equal((await session()).user.image, null);
  check(
    "updated credentials log in to the same account; removing avatar persists",
  );
  await page.goto(base + "/account?email=updated&error=TOKEN_EXPIRED");
  await page
    .getByRole("alert")
    .filter({ hasText: "邮箱验证链接已失效或无法使用" })
    .waitFor();
  check(
    "expired email callbacks display a failure instead of a completion message",
  );
  await pool.query(
    'DELETE FROM hsk_account WHERE "userId"=$1 AND "providerId"=$2',
    [userId, "credential"],
  );
  await pool.query(
    'INSERT INTO hsk_account(id,"accountId","providerId","userId","createdAt","updatedAt") VALUES($1,$1,$2,$3,now(),now())',
    [linkedId, "google", userId],
  );
  await page.goto(base + "/account");
  assert.equal(
    await page
      .getByRole("button", { name: "解除绑定", exact: true })
      .isDisabled(),
    true,
  );
  await page
    .getByText("当前尚未设置 HSK 账号密码。", { exact: false })
    .waitFor();
  const resetRequested = page.waitForResponse((r) =>
    r.url().endsWith("/api/auth/request-password-reset"),
  );
  await page
    .getByRole("button", { name: "发送设置密码邮件", exact: true })
    .click();
  assert.equal((await resetRequested).status(), 200);
  const resetMail = mails.findLast((m) => m.kind === "reset")!;
  assert.ok(resetMail);
  const resetRedirect = await auth.handler(new Request(resetMail.url));
  const resetToken = new URL(
    resetRedirect.headers.get("location")!,
  ).searchParams.get("token");
  assert.ok(resetToken);
  assert.equal(
    (
      await direct("reset-password", {
        token: resetToken,
        newPassword: nextPassword,
      })
    ).status,
    200,
  );
  const passwordSetup = await direct("sign-in/email", {
    username: changed,
    email: nextEmail,
    password: nextPassword,
  });
  assert.equal(passwordSetup.status, 200);
  check(
    "accounts without a credential password can request and complete password setup",
  );
  const anonymous = await browser.newContext();
  assert.equal(
    (
      await anonymous.request.delete(base + "/api/account/avatar", {
        headers: { Origin: base },
      })
    ).status(),
    401,
  );
  await anonymous.close();
  assert.equal(
    (
      await context.request.delete(base + "/api/account/avatar", {
        headers: { Origin: "https://untrusted.example" },
      })
    ).status(),
    403,
  );
  check("avatar HTTP API rejects anonymous and cross-origin writes");
  assert.deepEqual(report.errors, []);
} catch (error) {
  await page.screenshot({ path: join(output, "failure.png"), fullPage: true });
  console.log((await page.locator("body").innerText()).slice(-2000));
  throw error;
} finally {
  if (userId) {
    const objects = await pool.query(
      "SELECT version,pathname FROM hsk_avatar_cleanup WHERE user_id=$1",
      [userId],
    );
    for (const object of objects.rows)
      await del(object.pathname || avatarPath(userId, object.version));
    const row = await pool.query("SELECT image FROM hsk_user WHERE id=$1", [
      userId,
    ]);
    const value = row.rows[0]?.image;
    if (
      typeof value === "string" &&
      /^\/api\/account\/avatar\?v=[a-f0-9-]{36}$/.test(value)
    )
      if (!objects.rows.some((object) => object.version === value.slice(22)))
        await del(avatarPath(userId, value.slice(22)));
  }
  await writeFile(join(output, "report.json"), JSON.stringify(report, null, 2));
  await browser.close();
  if (userId) await pool.query("DELETE FROM hsk_user WHERE id=$1", [userId]);
  if (userId) {
    await pool.query("DELETE FROM hsk_avatar_cleanup WHERE user_id=$1", [
      userId,
    ]);
    await pool.query("DELETE FROM hsk_rate_limit WHERE key=$1", [
      `avatar:${userId}`,
    ]);
  }
  await pool.end();
}
