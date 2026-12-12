// Browser plugin not available: use existing Playwright + Chrome.
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import pg from "pg";
import { chromium } from "@playwright/test";
if (
  !process.env.DATABASE_URL ||
  !["localhost", "127.0.0.1"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw new Error("Use the local database.");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const id = randomUUID(),
  suffix = randomBytes(4).toString("hex"),
  taken = `taken_${suffix}`,
  available = `new_${suffix}`;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  extraHTTPHeaders: {
    "x-forwarded-for": `10.94.${parseInt(suffix.slice(0, 2), 16)}.5`,
  },
});
const page = await context.newPage();
page.setDefaultTimeout(12000);
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
const output = join(tmpdir(), "hsk-username-qa");
await mkdir(output, { recursive: true });
try {
  await pool.query(
    'INSERT INTO hsk_user(id,name,email,"emailVerified","createdAt","updatedAt",username,"displayUsername") VALUES($1,$2,$3,false,now(),now(),$2,$2)',
    [id, taken, `${taken}@example.com`],
  );
  await page.goto("http://127.0.0.1:3000/register", { timeout: 60000 });
  await page
    .getByText("Connecting…", { exact: true })
    .waitFor({ state: "hidden" });
  // Streamed HTML can precede both the loading hint and React hydration.
  // An enabled submit proves that the configured form has initialized.
  await page.locator(".auth-submit:enabled").waitFor({ timeout: 60000 });
  const input = page.getByLabel("Username", { exact: true }),
    hint = page.locator("#username-help"),
    submit = page.getByRole("button", { name: "Create account", exact: true });
  await input.fill(taken.toUpperCase());
  await hint.getByText("This username is taken.", { exact: true }).waitFor();
  assert.equal(await input.getAttribute("aria-invalid"), "true");
  assert.equal(await submit.isDisabled(), true);
  await page.screenshot({
    path: join(output, "desktop-taken.png"),
    fullPage: true,
  });
  await input.fill(available);
  await hint.getByText("Username available.", { exact: true }).waitFor();
  assert.equal(await submit.isEnabled(), true);
  await input.fill("a!");
  await hint
    .getByText("Use 3–24 letters, numbers, _ or -.", { exact: true })
    .waitFor();
  assert.equal(await submit.isDisabled(), true);
  await context.route("**/api/auth/is-username-available", async (route) => {
    const body = route.request().postDataJSON();
    if (body.username === `stale_${suffix}`) {
      await new Promise((r) => setTimeout(r, 800));
      await route.fulfill({ json: { available: false } }).catch(() => {});
    } else await route.continue();
  });
  const requested = page.waitForRequest(
    (r) =>
      r.url().endsWith("/is-username-available") &&
      r.postDataJSON().username === `stale_${suffix}`,
  );
  await input.fill(`stale_${suffix}`);
  await requested;
  await input.fill(available);
  await hint.getByText("Username available.", { exact: true }).waitFor();
  await page.waitForTimeout(900);
  assert.equal(await hint.innerText(), "Username available.");
  await context.unroute("**/api/auth/is-username-available");
  await context.route("**/api/auth/is-username-available", (r) =>
    r.fulfill({ status: 503, json: { error: "unavailable" } }),
  );
  await input.fill(`offline_${suffix}`);
  await hint
    .getByText(
      "Can’t check right now. You can still try creating your account.",
      { exact: true },
    )
    .waitFor();
  assert.equal(await submit.isEnabled(), true);
  await context.unroute("**/api/auth/is-username-available");
  await page.setViewportSize({ width: 390, height: 844 });
  await input.fill(taken);
  await hint.getByText("This username is taken.", { exact: true }).waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({
    path: join(output, "mobile-taken.png"),
    fullPage: true,
  });
  await input.fill(available);
  await hint.getByText("Username available.", { exact: true }).waitFor();
  await context.route("**/api/auth/sign-up/email", (r) =>
    r.fulfill({
      status: 400,
      json: { code: "USERNAME_IS_ALREADY_TAKEN", message: "taken" },
    }),
  );
  await page
    .getByLabel("Email", { exact: true })
    .fill(`${available}@example.com`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Study-test-password-42");
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("Study-test-password-42");
  await submit.click();
  await hint.getByText("This username is taken.", { exact: true }).waitFor();
  await input.fill(`changed_${suffix}`);
  await hint.getByText("Username available.", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS live duplicate/available/format feedback, normalized names, stale response cancellation, network fallback, submission race and mobile layout",
  );
} catch (error) {
  console.log(
    "hint",
    await page.locator("#username-help").innerText(),
    "input",
    await page.getByLabel("Username", { exact: true }).inputValue(),
    "errors",
    errors,
  );
  await page.screenshot({ path: join(output, "failure.png"), fullPage: true });
  throw error;
} finally {
  await browser.close();
  await pool.query("DELETE FROM hsk_user WHERE id=$1", [id]);
  await pool.end();
}
