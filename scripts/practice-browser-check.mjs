import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const base = process.env.HSK_TEST_URL ?? "http://127.0.0.1:3000";
const dir = new URL("../../tmp/practice-module-qa/", import.meta.url);
const output = (name) => fileURLToPath(new URL(name, dir));
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.HSK_BROWSER_CHANNEL ?? "chrome",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const report = {
  base,
  browser: "Playwright/Chrome (Browser plugin not available)",
  viewports: ["1440x1000", "390x844", "320x640"],
  checks: [],
  errors,
};
const check = (s) => {
  report.checks.push(s);
  console.log(`PASS ${s}`);
};
async function state() {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("hsk-study-room", 1);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("documents", "readonly"),
            r = tx.objectStore("documents").get("state");
          r.onsuccess = () => {
            resolve(r.result);
            db.close();
          };
          r.onerror = () => reject(r.error);
        };
        req.onerror = () => reject(req.error);
      }),
  );
}
async function choose(label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
async function start(ids, { timed = false, count = ids.length } = {}) {
  await page.goto(`${base}/practice?ids=${ids.join(",")}`);
  await page.getByRole("button", { name: "开始练习", exact: true }).waitFor();
  await page.getByLabel("每组题量", { exact: true }).fill(String(count));
  await choose("出题顺序", "按题库顺序");
  if (timed) await page.getByLabel("记录练习用时").check();
  await page.getByRole("button", { name: "开始练习", exact: true }).click();
  await page.locator(".quiz-prompt").waitFor();
}
async function questions(ids) {
  const r = await context.request.get(
    `${base}/api/catalog?type=questions&ids=${ids.join(",")}`,
  );
  assert.equal(r.status(), 200);
  return (await r.json()).data;
}
async function answer(index) {
  await page.locator(".quiz-option").nth(index).click();
  await page.keyboard.press("Enter");
  await page.locator(".answer-explanation").waitFor();
  await expect(page.locator(".practice-save-status")).toHaveText("进度已保存");
}
async function noOverflow() {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
}
try {
  await page.goto(`${base}/practice`);
  await page.getByRole("button", { name: "开始练习", exact: true }).waitFor();
  assert.equal(new URL(page.url()).pathname, "/practice");
  assert.match(await page.title(), /HSK/);
  for (const [level, count] of [
    [4, 130],
    [5, 150],
    [6, 89],
  ]) {
    await page
      .getByRole("button", { name: `HSK${level}`, exact: true })
      .click();
    await expect(page.locator(".practice-section-title")).toContainText(
      `本级 ${count} 题`,
    );
    const r = await context.request.get(
        `${base}/api/catalog?type=question-index&level=${level}`,
      ),
      rows = (await r.json()).data;
    assert.equal(rows.length, count);
    assert.ok(
      rows.every(
        (q) => !("answer" in q) && !("options" in q) && !("passage" in q),
      ),
    );
    for (const d of ["词汇应用", "语法表达", "阅读理解"]) {
      await page.getByRole("tab", { name: new RegExp(`^${d}`) }).click();
      assert.ok((await page.locator(".practice-type").count()) > 1);
    }
    await page.getByRole("tab", { name: /^全部练习/ }).click();
  }
  await page.getByRole("button", { name: "HSK5", exact: true }).click();
  await expect(page.locator(".practice-section-title")).toContainText(
    "本级 150 题",
  );
  await page.screenshot({ path: output("desktop-setup.png") });
  check(
    "all three level banks and domain selectors render real counts; initial index omits answers and passages",
  );
  const ids = ["exercise5-001", "exercise5-002"],
    qs = await questions(ids),
    byId = new Map(qs.map((q) => [q.id, q]));
  await start(ids, { timed: true });
  const wrong = (byId.get(ids[0]).answer + 1) % 4;
  await page.locator(".quiz-prompt").focus();
  await page.keyboard.press(String.fromCharCode(65 + wrong));
  await expect(page.locator(".quiz-option").nth(wrong)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".practice-position")).toContainText("第 2 / 2");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".quiz-option").nth(wrong)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  assert.equal((await state()).attempts.length, 0);
  await page
    .locator(".practice-save-status")
    .filter({ hasText: "进度已保存" })
    .waitFor();
  await page.reload();
  await page.getByRole("button", { name: "继续练习", exact: true }).click();
  await page.locator(".quiz-prompt").waitFor();
  await expect(page.locator(".quiz-option").nth(wrong)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  check(
    "keyboard selection/navigation and unsubmitted answers survive refresh without creating attempts",
  );
  await page.getByRole("button", { name: "暂停", exact: true }).click();
  await page
    .getByRole("heading", { name: "练习已暂停", exact: true })
    .waitFor();
  const frozen = await page.locator(".timer-display").innerText();
  await page.waitForTimeout(1200);
  assert.equal(await page.locator(".timer-display").innerText(), frozen);
  await page.getByRole("button", { name: "继续练习", exact: true }).click();
  await page.locator(".quiz-prompt").focus();
  await page.keyboard.press("Enter");
  await page.locator(".answer-explanation").waitFor();
  await expect(page.locator(".answer-explanation")).toContainText("需要再看看");
  assert.equal(
    await page.locator(".practice-option-explanations li").count(),
    4,
  );
  await page
    .locator(".practice-question-meta")
    .getByRole("button", { name: "收藏", exact: true })
    .click();
  await page.locator(".practice-note summary").click();
  await page
    .getByLabel("个人笔记", { exact: true })
    .fill("先确认信息。ภาษาไทย，ABC 左右键不换题。");
  await page.getByLabel("个人笔记", { exact: true }).press("ArrowRight");
  await expect(page.locator(".practice-position")).toContainText("第 1 / 2");
  await page.getByRole("button", { name: "保存笔记", exact: true }).click();
  await page.locator(".note-actions").getByText("已保存在此浏览器").waitFor();
  await page.reload();
  await page.getByRole("button", { name: "继续练习", exact: true }).click();
  await page.locator(".answer-explanation").waitFor();
  assert.equal((await state()).attempts.length, 1);
  await expect(
    page.getByRole("button", { name: "提交答案", exact: true }),
  ).toHaveCount(0);
  check(
    "timer pauses, wrong-answer explanations/favorites/notes persist, and reload cannot resubmit the same answer",
  );
  await page.getByRole("button", { name: "下一题", exact: true }).click();
  await answer(byId.get(ids[1]).answer);
  await page.getByRole("button", { name: "完成练习", exact: true }).click();
  await page
    .getByRole("heading", { name: "本组练习完成", exact: true })
    .waitFor();
  await expect(page.locator(".practice-result-heading")).toContainText(
    "答对 1 / 2",
  );
  assert.equal((await state()).attempts.length, 2);
  await page.getByRole("button", { name: "逐题回看", exact: true }).click();
  await page.locator(".answer-explanation").waitFor();
  await page.getByRole("button", { name: "返回本组结果", exact: true }).click();
  await page.getByRole("button", { name: "只练本组错题", exact: true }).click();
  await page.locator(".quiz-prompt").waitFor();
  await expect(page.locator(".practice-position")).toContainText("第 1 / 1");
  await answer(byId.get(ids[0]).answer);
  await page.getByRole("button", { name: "完成练习", exact: true }).click();
  await page
    .getByRole("heading", { name: "本组练习完成", exact: true })
    .waitFor();
  assert.equal(
    (await state()).attempts.filter((a) => a.questionId === ids[0]).length,
    2,
  );
  check(
    "results reflect the whole group; per-question review and wrong-only retry retain the earlier wrong attempt",
  );
  await page.getByRole("button", { name: "返回练习设置", exact: true }).click();
  await page.getByRole("tab", { name: "练习记录", exact: true }).click();
  assert.equal(await page.locator(".practice-history li").count(), 2);
  await page.getByRole("tab", { name: /^全部练习/ }).click();
  await choose("练习范围", "待巩固错题");
  await expect(page.locator(".practice-selection-count")).toContainText(
    "筛选到 0 题",
  );
  await choose("练习范围", "收藏题目");
  await expect(page.locator(".practice-selection-count")).toContainText(
    "筛选到 1 题",
  );
  await choose("练习范围", "还没做过");
  await expect(page.locator(".practice-selection-count")).toContainText(
    "筛选到 0 题",
  );
  await page.goto(`${base}/practice`);
  await page.getByRole("button", { name: "开始练习", exact: true }).waitFor();
  await choose("题目来源", "官方样题");
  await expect(page.locator(".practice-selection-count")).toContainText(
    "筛选到 6 题",
  );
  check(
    "history and unseen/favorite/latest-mistake/source filters use actual persisted attempts",
  );
  const orderingId = "exercise5-035",
    oq = (await questions([orderingId]))[0];
  await start([orderingId]);
  await page.locator(".quiz-option").nth(0).click();
  await page.locator(".quiz-option").nth(1).click();
  await page.getByRole("button", { name: "撤销一步", exact: true }).click();
  assert.equal(await page.locator(".ordering-slot").count(), 1);
  await page.getByRole("button", { name: /移除第1项/ }).click();
  assert.equal(await page.locator(".ordering-slot").count(), 0);
  for (const n of oq.answer) await page.locator(".quiz-option").nth(n).click();
  await page.getByRole("button", { name: "提交答案", exact: true }).click();
  await expect(page.locator(".answer-explanation")).toContainText("回答正确");
  check(
    "ordering supports undo/removing a slot and grades the exact saved order",
  );
  const faultId = "exercise5-003",
    fq = (await questions([faultId]))[0];
  await start([faultId]);
  await page.locator(".quiz-option").nth(fq.answer).click();
  await expect(page.locator(".practice-save-status")).toHaveText("进度已保存");
  const before = (await state()).attempts.length;
  await page.evaluate(() => {
    window.__practicePut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("QA full storage", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: "提交答案", exact: true }).click();
  await page.getByRole("button", { name: "重试保存", exact: true }).waitFor();
  assert.equal((await state()).attempts.length, before);
  await expect(page.locator(".quiz-option").nth(fq.answer)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = window.__practicePut;
  });
  await page.getByRole("button", { name: "重试保存", exact: true }).click();
  await page.locator(".answer-explanation").waitFor();
  assert.equal((await state()).attempts.length, before + 1);
  await page.reload();
  await page.getByRole("button", { name: "继续练习", exact: true }).click();
  await page.locator(".answer-explanation").waitFor();
  assert.equal((await state()).attempts.length, before + 1);
  check(
    "injected storage failure preserves the answer; retry stores session+attempt once without partial data",
  );
  await page.getByRole("button", { name: "暂停并返回", exact: true }).click();
  await page.goto(`${base}/settings`);
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出个人记录", exact: true }).click();
  const dl = await downloaded;
  const path = await dl.path();
  const { readFile } = await import("node:fs/promises");
  const backup = JSON.parse(await readFile(path, "utf8"));
  assert.ok(Object.keys(backup.practiceSessions).length >= 4);
  assert.equal(backup.attempts.length, before + 1);
  await page.getByLabel("导入学习备份", { exact: true }).setInputFiles({
    name: "practice-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page.getByRole("heading", { name: "导入预览", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "合并并保留已有内容", exact: true })
    .click();
  assert.equal((await state()).attempts.length, before + 1);
  check(
    "actual JSON export/import includes practice groups and safe merge does not duplicate attempts",
  );
  await page.goto(`${base}/practice?knowledge=g5-013`);
  await page.getByRole("button", { name: "开始练习", exact: true }).waitFor();
  await expect(page.locator(".practice-selection-count")).toContainText(
    "筛选到 3 题",
  );
  const qr = await context.request.get(
    `${base}/api/catalog?type=question-index&ids=q6-015`,
  );
  assert.equal((await qr.json()).data[0].level, 6);
  check(
    "grammar-linked and exact-question links stay usable with stable IDs, including cross-level targets",
  );
  await start(["exercise5-029"]);
  await noOverflow();
  await page.locator(".quiz-option").first().click();
  await page.getByRole("button", { name: "提交答案", exact: true }).click();
  await page.locator(".answer-explanation").waitFor();
  await page.screenshot({ path: output("desktop-answer.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: output("mobile-reading.png") });
  await noOverflow();
  const passageColors = await page.locator(".passage").evaluate((el) => ({
    bg: getComputedStyle(el).backgroundColor,
    fg: getComputedStyle(el).color,
  }));
  assert.equal(passageColors.bg, "rgb(245, 248, 246)");
  await page.getByRole("button", { name: "暂停并返回", exact: true }).click();
  await page.goto(`${base}/practice`);
  await page.getByRole("button", { name: "开始练习", exact: true }).waitFor();
  await page.screenshot({ path: output("mobile-setup.png") });
  await noOverflow();
  await page.setViewportSize({ width: 320, height: 640 });
  await noOverflow();
  await start(["exercise4-035"]);
  await noOverflow();
  check(
    "desktop and mobile question/setup layouts fit, with readable passage contrast and 320px overflow check",
  );
  // Separate React providers sharing IndexedDB reproduce stale-window writes.
  await page.setViewportSize({ width: 1440, height: 1000 });
  const sharedIds = ["exercise5-004", "exercise5-005"],
    sharedQuestions = await questions(sharedIds),
    sharedById = new Map(sharedQuestions.map((q) => [q.id, q]));
  await start(sharedIds);
  const other = await context.newPage();
  other.on("pageerror", (e) => errors.push(e.message));
  await other.goto(`${base}/practice?ids=${sharedIds.join(",")}`);
  await other.getByRole("button", { name: "继续练习", exact: true }).click();
  await other.locator(".quiz-prompt").waitFor();
  const firstCorrect = sharedById.get(sharedIds[0]).answer;
  await other
    .locator(".quiz-option")
    .nth((firstCorrect + 1) % 4)
    .click();
  await expect(other.locator(".practice-save-status")).toHaveText("进度已保存");
  await answer(firstCorrect);
  const beforeStale = (await state()).attempts.length;
  await other.getByRole("button", { name: "提交答案", exact: true }).click();
  await other.locator(".answer-explanation").waitFor();
  assert.equal((await state()).attempts.length, beforeStale);
  await expect(other.locator(".quiz-option").nth(firstCorrect)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await other.getByRole("button", { name: "下一题", exact: true }).click();
  const secondWrong = (sharedById.get(sharedIds[1]).answer + 1) % 4;
  await other.locator(".quiz-option").nth(secondWrong).click();
  await other.getByRole("button", { name: "提交答案", exact: true }).click();
  await other.locator(".answer-explanation").waitFor();
  await other.getByRole("button", { name: "完成练习", exact: true }).click();
  await other
    .getByRole("heading", { name: "本组练习完成", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "下一题", exact: true }).click();
  await page
    .getByRole("heading", { name: "本组练习完成", exact: true })
    .waitFor();
  await expect(page.locator(".practice-result-heading")).toContainText(
    "答对 1 / 2",
  );
  const finalShared = (await state()).practiceSessions;
  const shared = Object.values(finalShared).find(
    (s) => s.questionIds.join(",") === sharedIds.join(","),
  );
  assert.equal(shared.completed, true);
  assert.equal(Object.keys(shared.attemptIds).length, 2);
  assert.equal(shared.answers[sharedIds[0]], firstCorrect);
  await other.close();
  check(
    "two windows cannot overwrite submitted answers/completion; duplicate submission keeps the original answer and grading aligned",
  );
  assert.equal(
    await page.locator("nextjs-portal").filter({ hasText: /error/i }).count(),
    0,
  );
  assert.deepEqual(errors, []);
  check(
    "correct page identity, substantive content and no framework/runtime/console errors",
  );
} catch (e) {
  report.failure = e.message;
  await page.screenshot({ path: output("failure.png") }).catch(() => {});
  throw e;
} finally {
  await writeFile(
    new URL("verification.json", dir),
    JSON.stringify(report, null, 2),
  );
  await browser.close();
}
