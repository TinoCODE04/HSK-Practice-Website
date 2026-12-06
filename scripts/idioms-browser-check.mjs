import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const base = process.env.HSK_TEST_URL ?? "http://127.0.0.1:3000";
const dir = new URL("../../tmp/idioms-module-qa/", import.meta.url);
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
});
const page = await context.newPage(),
  errors = [],
  checks = [];
page.on("pageerror", (error) => errors.push(error.message));
const pass = (text) => {
  checks.push(text);
  console.log(`PASS ${text}`);
};
async function state() {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("hsk-study-room", 1);
        request.onsuccess = () => {
          const db = request.result;
          const item = db
            .transaction("documents", "readonly")
            .objectStore("documents")
            .get("state");
          item.onsuccess = () => {
            resolve(item.result);
            db.close();
          };
          item.onerror = () => reject(item.error);
        };
        request.onerror = () => reject(request.error);
      }),
  );
}
const screenshot = (name) =>
  page.screenshot({ path: fileURLToPath(new URL(name, dir)), fullPage: true });
try {
  await page.goto(`${base}/idioms`);
  await expect(page.locator(".idiom-card")).toHaveCount(130);
  const nav = await page.locator("nav.navigation a").allTextContents();
  assert.equal(nav[nav.indexOf("语法") + 1], "成语");
  await expect(
    page.locator(".topbar").getByRole("button", { name: "HSK5", exact: true }),
  ).toHaveCount(0);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await screenshot("desktop-list.png");
  pass(
    "desktop unified directory: 130 entries, compact layout, sidebar order, no HSK filter",
  );
  await page.getByLabel("搜索成语", { exact: true }).fill("yijuliangde");
  await expect(page.locator(".idiom-card")).toHaveCount(1);
  await page
    .getByRole("button", { name: "学习成语：一举两得", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".idiom-reader-heading h2")).toHaveText(
    "一举两得",
  );
  await expect(dialog.locator(".idiom-examples > article")).toHaveCount(3);
  await expect(dialog.getByText("使用提醒", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "收藏", exact: true }).click();
  await dialog.getByRole("button", { name: "已掌握", exact: true }).click();
  await dialog
    .getByLabel("个人笔记", { exact: true })
    .fill("成语笔记：一次行动取得两种效果。" + "p".repeat(160));
  const recordId = await page.evaluate(() =>
    new URL(location.href).searchParams.get("id"),
  );
  await page.keyboard.press("ArrowLeft");
  assert.equal(new URL(page.url()).searchParams.get("id"), recordId);
  await dialog
    .getByRole("button", { name: "关闭成语详情", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  assert.ok((await state()).records[recordId].note.startsWith("成语笔记"));
  await page.reload();
  await expect(page.locator(".idiom-card")).toHaveCount(130);
  await page.getByLabel("成语学习筛选").selectOption("mastered");
  await expect(page.locator(".idiom-card")).toHaveCount(1);
  pass(
    "search and detail: three contextual examples; bookmark, mastery and long notes survive close and reload; arrows do not navigate inside textarea",
  );
  await page.getByLabel("成语学习筛选").selectOption("all");
  const first = page.locator(".idiom-card-open").first();
  await first.click();
  await expect(dialog.locator(".idiom-reader-heading h2")).toBeVisible();
  const old = await dialog.locator(".idiom-reader-heading h2").textContent();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.locator(".idiom-reader-heading h2")).not.toHaveText(old);
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.locator(".idiom-reader-heading h2")).toHaveText(old);
  await screenshot("desktop-detail.png");
  await dialog.getByRole("button", { name: "关闭成语详情" }).click();
  pass("keyboard left/right navigation and stable detail panel");
  await page.locator(".idiom-card-open").first().click();
  await expect(dialog.locator(".idiom-reader-heading h2")).toHaveText(old);
  await dialog
    .getByLabel("个人笔记", { exact: true })
    .fill("保存失败后仍保留的笔记");
  const draftId = new URL(page.url()).searchParams.get("id");
  await page.evaluate(() => {
    window.__idiomPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("QA full storage", "QuotaExceededError");
    };
  });
  await dialog.getByRole("button", { name: "下一条", exact: true }).click();
  await expect(
    dialog.getByText("笔记尚未保存，请重试后再离开。", { exact: true }),
  ).toBeVisible();
  assert.equal(new URL(page.url()).searchParams.get("id"), draftId);
  await expect(dialog.getByLabel("个人笔记", { exact: true })).toHaveValue(
    "保存失败后仍保留的笔记",
  );
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = window.__idiomPut;
  });
  await dialog.getByRole("button", { name: "下一条", exact: true }).click();
  await expect(dialog.locator(".idiom-reader-heading h2")).not.toHaveText(old);
  assert.equal((await state()).records[draftId].note, "保存失败后仍保留的笔记");
  await dialog.getByRole("button", { name: "关闭成语详情" }).click();
  pass(
    "storage failure blocks navigation and retains typed notes; retry saves before moving",
  );
  await page.goto(`${base}/collections`);
  await page
    .getByRole("navigation", { name: "学习导航" })
    .getByRole("link", { name: "成语", exact: true })
    .click();
  await expect(page.locator(".idiom-card")).toHaveCount(130);
  await page.locator(".idiom-card-open").first().click();
  await expect(dialog.locator(".idiom-reader-heading h2")).toBeVisible();
  await dialog
    .getByLabel("个人笔记", { exact: true })
    .fill("返回后恢复的未保存草稿");
  await page.evaluate(() => {
    window.__idiomPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("QA full storage", "QuotaExceededError");
    };
  });
  await page.goBack();
  await expect(page).toHaveURL(`${base}/collections`);
  await page.goForward();
  await expect(dialog.getByLabel("个人笔记", { exact: true })).toHaveValue(
    "返回后恢复的未保存草稿",
  );
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = window.__idiomPut;
  });
  await dialog.getByRole("button", { name: "关闭成语详情" }).click();
  pass(
    "browser Back and Forward restore unsaved idiom draft after storage failure",
  );
  for (const level of ["HSK4", "HSK5", "HSK6"]) {
    await page.goto(`${base}/collections`);
    await page
      .locator(".topbar")
      .getByRole("button", { name: level, exact: true })
      .click();
    await expect(
      page.locator(".saved-record").filter({ hasText: "一举两得" }),
    ).toBeVisible();
  }
  pass(
    "idiom bookmarks and notes are visible across HSK4, HSK5 and HSK6 collections",
  );
  await page.goto(`${base}/search?q=${encodeURIComponent("一举两得")}`);
  await page.getByRole("button").filter({ hasText: "一举两得" }).click();
  await expect(dialog.locator(".idiom-reader-heading h2")).toHaveText(
    "一举两得",
  );
  assert.equal((await state()).settings.level, 6);
  pass(
    "global search opens idiom details without changing the selected HSK level",
  );
  await dialog.getByRole("button", { name: "关闭成语详情" }).click();
  await page.goto(`${base}/settings`);
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出个人记录", exact: true }).click();
  const download = await downloadEvent;
  const backup = JSON.parse(await readFile(await download.path(), "utf8"));
  assert.ok(
    backup.records[recordId].favorite &&
      backup.records[recordId].mastery === "mastered" &&
      backup.records[recordId].note.startsWith("成语笔记"),
  );
  await page.getByLabel("导入学习备份", { exact: true }).setInputFiles({
    name: "idioms-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page.getByRole("heading", { name: "导入预览", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "合并并保留已有内容", exact: true })
    .click();
  assert.equal(
    (await state()).records[recordId].note,
    backup.records[recordId].note,
  );
  pass(
    "real JSON export and merge import preserve idiom mastery, bookmarks and notes",
  );
  await page.goto(`${base}/idioms`);
  await page.getByLabel("搜索成语", { exact: true }).fill("没有这条成语测试");
  await expect(
    page.getByText("没有符合条件的成语", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "清除成语搜索" }).click();
  await expect(page.locator(".idiom-card")).toHaveCount(130);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`${base}/idioms`);
    await expect(page.locator(".idiom-card")).toHaveCount(130);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page.locator(".idiom-card-open").first().click();
    await expect(dialog.locator(".idiom-reader-heading h2")).toBeVisible();
    await dialog
      .getByLabel("个人笔记", { exact: true })
      .fill("汉字笔记" + "p".repeat(240));
    assert.equal(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
      true,
    );
    await screenshot(`mobile-${width}-detail.png`);
    await dialog.getByRole("button", { name: "关闭成语详情" }).click();
  }
  pass(
    "empty search and 390/320px mobile layouts: no horizontal overflow, long notes wrap",
  );
  await page.route("**/api/catalog?type=idioms", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "暂时无法读取成语，请重试。" }),
    }),
  );
  await page.reload();
  await expect(
    page.getByText("暂时无法读取成语，请重试。", { exact: true }),
  ).toBeVisible();
  await page.unroute("**/api/catalog?type=idioms");
  await page.getByRole("button", { name: "重试", exact: true }).click();
  await expect(page.locator(".idiom-card")).toHaveCount(130);
  pass("catalog failure has a working retry and recovers without fake content");
  await context.close();
} finally {
  await writeFile(
    new URL("browser-report.json", dir),
    JSON.stringify({ checks, errors }, null, 2),
  );
  await browser.close();
}
assert.deepEqual(errors, []);
