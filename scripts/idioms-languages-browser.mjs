import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const base = "http://127.0.0.1:3000",
  dir = new URL("../../tmp/idioms-languages-qa/", import.meta.url);
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  }),
  page = await context.newPage(),
  errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(e.message));
async function language(scope, name, checked) {
  const control = scope.getByLabel(name, { exact: true });
  await expect(control).toBeEnabled();
  if ((await control.isChecked()) !== checked) await control.click();
  await expect(control).toBeChecked({ checked });
}
try {
  const index = (
    await (await context.request.get(`${base}/api/catalog?type=idioms`)).json()
  ).data;
  assert.equal(index.length, 130);
  for (const row of index) {
    const detail = (
      await (
        await context.request.get(`${base}/api/catalog?type=idiom&id=${row.id}`)
      ).json()
    ).data;
    assert.ok(
      detail.definitionEn &&
        detail.definitionTh &&
        detail.examples.length === 3 &&
        detail.examples.every((e) => e.en && e.th),
      row.term,
    );
  }
  checks.push(
    "all130 live database definitions and390 examples include English and Thai",
  );
  await page.goto(`${base}/idioms`);
  const header = page.locator(".idioms-heading");
  await language(header, "English", true);
  await language(header, "ไทย", true);
  await page.locator(".idiom-card-open").first().click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.locator(".idiom-definition-translations [lang=en]"),
  ).toBeVisible();
  await expect(
    dialog.locator(".idiom-definition-translations [lang=th]"),
  ).toBeVisible();
  await expect(dialog.locator(".idiom-examples [lang=en]")).toHaveCount(3);
  await expect(dialog.locator(".idiom-examples [lang=th]")).toHaveCount(3);
  await language(dialog, "English", false);
  await expect(dialog.locator("[lang=en]")).toHaveCount(0);
  await expect(dialog.locator(".idiom-definition")).toBeVisible();
  await expect(dialog.locator(".idiom-examples [lang=th]")).toHaveCount(3);
  await language(dialog, "ไทย", false);
  await expect(dialog.locator("[lang=th]")).toHaveCount(0);
  await page.reload();
  await expect(dialog.locator(".idiom-definition")).toBeVisible();
  await expect(dialog.getByLabel("English", { exact: true })).not.toBeChecked();
  await expect(dialog.getByLabel("ไทย", { exact: true })).not.toBeChecked();
  await language(dialog, "English", true);
  await language(dialog, "ไทย", true);
  const previousTerm = await dialog
    .locator(".idiom-reader-heading h2")
    .textContent();
  await dialog.getByRole("button", { name: "关闭成语详情" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.locator(".idiom-reader-heading h2")).not.toHaveText(
    previousTerm,
  );
  await expect(dialog.locator(".idiom-examples [lang=en]")).toHaveCount(3);
  await page.screenshot({ path: fileURLToPath(new URL("desktop.png", dir)) });
  checks.push(
    "language switches independently control definitions and examples, survive reload and work after navigation",
  );
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await dialog
      .locator(".idiom-examples [lang=th]")
      .first()
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: fileURLToPath(new URL(`mobile-${width}.png`, dir)),
    });
  }
  checks.push("390/320px translated paragraphs wrap inside the reader");
} finally {
  await writeFile(
    new URL("report.json", dir),
    JSON.stringify({ checks, errors }, null, 2),
  );
  await browser.close();
}
assert.deepEqual(errors, []);
console.log(JSON.stringify({ checks, errors }));
