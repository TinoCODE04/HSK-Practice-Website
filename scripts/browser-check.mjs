import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
const base = process.env.HSK_TEST_URL ?? "http://127.0.0.1:3000";
const output = process.env.HSK_QA_DIR ?? join(tmpdir(), "hsk-study-web-qa");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel:
    process.env.HSK_BROWSER_CHANNEL ??
    (process.platform === "win32" ? "chrome" : undefined),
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
  viewports: ["1440x1000", "390x844"],
  checks: [],
  errors,
};
const check = (name) => {
  report.checks.push(name);
  console.log(`PASS ${name}`);
};
try {
  await page.goto(`${base}/vocabulary`);
  await page
    .getByText("1600 个词条 · 筛选后 1600 个", { exact: true })
    .waitFor();
  await page.getByTestId("word-cell").first().waitFor();
  assert.equal(await page.getByRole("dialog").count(), 0);
  assert.ok((await page.locator(".vocab-grid").boundingBox()).width > 1000);
  assert.ok(
    await page
      .locator(".vocab-cell-main strong")
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) <= 18),
  );
  assert.equal(
    await page.locator(".vocab-cell-number").first().innerText(),
    "1",
  );
  assert.equal(await page.locator(".vocab-cell-definition").count(), 0);
  assert.equal(
    await page
      .locator(".vocab-grid-row")
      .first()
      .getByTestId("word-cell")
      .count(),
    8,
  );
  assert.ok(
    await page
      .locator(".vocab-cell-number")
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 15),
  );
  assert.ok(
    await page
      .getByTestId("word-cell")
      .first()
      .evaluate((el) => el.getBoundingClientRect().height <= 76),
  );
  assert.equal(
    await page.getByRole("button", { name: "下一页词汇", exact: true }).count(),
    0,
  );
  assert.ok((await page.getByTestId("word-cell").count()) < 256);
  assert.equal(
    await page
      .getByRole("button", { name: "随机一个词汇", exact: true })
      .count(),
    0,
  );
  const alphabet = page.getByRole("group", { name: "拼音首字母", exact: true });
  assert.deepEqual(await alphabet.getByRole("button").allTextContents(), [
    "全部",
    ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  ]);
  const search = page.getByRole("textbox", { name: "搜索本级词汇" });
  await alphabet.locator('[data-letter="A"]').click();
  await page.waitForFunction(() => {
    const count = Number(
      document.querySelector(".vocab-grid")?.getAttribute("data-total"),
    );
    return count > 0 && count < 1600;
  });
  assert.deepEqual(
    (await page.locator(".vocab-cell-main strong").allTextContents()).slice(
      0,
      4,
    ),
    ["唉", "哎", "爱护", "哎呀"],
  );
  await search.fill("chengdan");
  await page.getByText("当前范围没有符合条件的词汇", { exact: true }).waitFor();
  await alphabet.locator('[data-letter="C"]').click();
  await page.getByText("1 个词条 · 筛选后 1 个", { exact: true }).waitFor();
  await page.getByRole("button", { name: "学习 承担", exact: true }).waitFor();
  await alphabet.locator('[data-letter="I"]').click();
  await page.getByText("当前范围没有符合条件的词汇", { exact: true }).waitFor();
  await alphabet.locator('[data-letter="all"]').click();
  await page.getByRole("button", { name: "学习 承担", exact: true }).waitFor();
  await search.fill("");
  await page
    .getByText("1600 个词条 · 筛选后 1600 个", { exact: true })
    .waitFor();
  await alphabet.locator('[data-letter="A"]').focus();
  await page.keyboard.press("End");
  assert.equal(
    await alphabet
      .locator('[data-letter="Z"]')
      .evaluate((el) => el === document.activeElement),
    true,
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => {
    const count = Number(
      document.querySelector(".vocab-grid")?.getAttribute("data-total"),
    );
    return count > 0 && count < 1600;
  });
  await alphabet.locator('[data-letter="all"]').click();
  await page
    .getByText("1600 个词条 · 筛选后 1600 个", { exact: true })
    .waitFor();
  check(
    "all A-Z pinyin filters combine with search, empty results and keyboard navigation; random removed",
  );
  await page.screenshot({
    path: join(output, "desktop.png"),
    fullPage: false,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "筛选", exact: true }).click();
  await page.getByRole("combobox", { name: "学习状态", exact: true }).click();
  assert.deepEqual(await page.getByRole("option").allTextContents(), [
    "全部状态",
    "学习中",
    "已掌握",
  ]);
  await page.keyboard.press("Escape");
  await search.fill("chengdan");
  await page.getByText("1 个词条 · 筛选后 1 个", { exact: true }).waitFor();
  await page.getByRole("button", { name: "学习 承担", exact: true }).click();
  await page.getByTestId("word-title").filter({ hasText: "承担" }).waitFor();
  const detail = page.getByRole("dialog", {
    name: "词汇学习详情",
    exact: true,
  });
  assert.deepEqual(
    await detail
      .getByRole("group", { name: "学习状态", exact: true })
      .getByRole("button")
      .allTextContents(),
    ["学习中", "已掌握"],
  );
  assert.equal(
    await detail
      .getByRole("button", { name: "学习中", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(
    await page.locator('.vocab-grid [data-slot="badge"]').count(),
    0,
  );
  assert.equal(await page.locator('a[href*="flashcards"]').count(), 0);
  check(
    "compact word-and-pinyin dictionary, bounded DOM and two learning states",
  );
  await detail.getByRole("button", { name: "已掌握", exact: true }).click();
  await detail
    .getByRole("textbox", { name: "个人笔记", exact: true })
    .fill("自动验证笔记：承担责任 / รับผิดชอบ");
  await detail
    .getByRole("textbox", { name: "个人笔记", exact: true })
    .press("Tab");
  await detail
    .getByRole("status")
    .filter({ hasText: "已保存在此浏览器" })
    .waitFor();
  await detail.getByRole("button", { name: "收藏", exact: true }).click();
  await detail.getByRole("button", { name: "取消收藏", exact: true }).waitFor();
  await page.reload();
  await page.getByTestId("word-title").filter({ hasText: "承担" }).waitFor();
  assert.equal(
    await detail
      .getByRole("button", { name: "已掌握", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(
    await detail
      .getByRole("textbox", { name: "个人笔记", exact: true })
      .inputValue(),
    "自动验证笔记：承担责任 / รับผิดชอบ",
  );
  await detail.getByRole("button", { name: "取消收藏", exact: true }).waitFor();
  check("mastery, note and favorite persist after reload");
  await detail
    .getByRole("textbox", { name: "个人笔记", exact: true })
    .fill("自动验证笔记：承担责任 / รับผิดชอบ，保留繁體筆記。");
  await page.keyboard.press("Escape");
  await detail.waitFor({ state: "hidden" });
  await page.getByText("本机已保存", { exact: true }).waitFor();
  await page.reload();
  await page.getByRole("button", { name: "学习 承担", exact: true }).click();
  assert.equal(
    await detail
      .getByRole("textbox", { name: "个人笔记", exact: true })
      .inputValue(),
    "自动验证笔记：承担责任 / รับผิดชอบ，保留繁體筆記。",
  );
  await detail.getByRole("button", { name: "关闭词条", exact: true }).click();
  await detail.waitFor({ state: "hidden" });
  check(
    "Escape commits notes, preserves personal script and closes back to word grid",
  );
  await search.fill("称1");
  const homograph = page.getByRole("button", { name: "学习 称", exact: true });
  await homograph.click();
  await detail.getByTestId("word-title").filter({ hasText: "称" }).waitFor();
  assert.equal(await detail.getByTestId("word-title").innerText(), "称");
  assert.equal(await detail.locator("h2 sup").count(), 0);
  await detail.getByRole("button", { name: "关闭词条", exact: true }).click();
  await detail.waitFor({ state: "hidden" });
  await search.fill("chengdan");
  await page.getByText("1 个词条 · 筛选后 1 个", { exact: true }).waitFor();
  check(
    "homograph numbers hidden, source entries preserved and tone-free pinyin search",
  );
  await search.fill("驚訝");
  await page.getByRole("button", { name: "学习 哎呀", exact: true }).click();
  await detail.getByTestId("word-title").filter({ hasText: "哎呀" }).waitFor();
  assert.ok(
    (await detail.locator(".definition-text").first().innerText()).includes(
      "惊讶",
    ),
  );
  assert.ok(!(await detail.locator(".definitions").innerText()).includes("驚"));
  assert.ok(
    !(await detail.locator(".example-chinese").allTextContents())
      .join("")
      .includes("讓我帶你"),
  );
  const readerBox = await detail.boundingBox();
  assert.ok(readerBox.width >= 800 && readerBox.width <= 960);
  assert.ok(Math.abs(readerBox.x - (1440 - readerBox.width) / 2) < 2);
  await page.screenshot({
    path: join(output, "desktop-reader.png"),
    fullPage: false,
    animations: "disabled",
  });
  await detail.getByRole("button", { name: "关闭词条", exact: true }).click();
  await detail.waitFor({ state: "hidden" });
  check(
    "traditional search finds simplified definitions and examples in centered reader",
  );
  await search.fill("");
  await page.getByRole("button", { name: "HSK4", exact: true }).click();
  await page
    .getByText("1000 个词条 · 筛选后 1000 个", { exact: true })
    .waitFor();
  await page.getByRole("button", { name: "累计", exact: true }).click();
  await page
    .getByText("2000 个词条 · 筛选后 2000 个", { exact: true })
    .waitFor();
  await page.getByRole("button", { name: "HSK6", exact: true }).click();
  await page
    .getByText("5400 个词条 · 筛选后 5400 个", { exact: true })
    .waitFor();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const lastWord = page.locator('[data-word-id="v-5400"]');
  await lastWord.waitFor();
  assert.equal(
    await page
      .getByTestId("word-cell")
      .filter({ has: lastWord })
      .locator(".vocab-cell-number")
      .innerText(),
    "5400",
  );
  assert.ok((await page.getByTestId("word-cell").count()) < 256);
  await lastWord.click();
  await detail
    .locator(".vocab-reader-position")
    .filter({ hasText: "5400 / 5400" })
    .waitFor();
  assert.equal(
    await detail
      .locator(".vocab-reader-toolbar")
      .getByRole("button", { name: "下一个词", exact: true })
      .isEnabled(),
    false,
  );
  await detail.getByRole("button", { name: "关闭词条", exact: true }).click();
  await detail.waitFor({ state: "hidden" });
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("data-word-id") === "v-5400",
  );
  check(
    "5400-word continuous scrolling reaches final word and restores keyboard focus",
  );
  await page.getByRole("button", { name: "本级", exact: true }).click();
  await page
    .getByText("1800 个词条 · 筛选后 1800 个", { exact: true })
    .waitFor();
  await page.getByRole("button", { name: "HSK5", exact: true }).click();
  await page
    .getByText("1600 个词条 · 筛选后 1600 个", { exact: true })
    .waitFor();
  check("base and cumulative scopes match all official boundaries");
  await page.getByRole("button", { name: "筛选", exact: true }).click();
  await page.getByRole("combobox", { name: "学习状态", exact: true }).click();
  await page.getByRole("option", { name: "学习中", exact: true }).click();
  await page
    .getByText("1600 个词条 · 筛选后 1599 个", { exact: true })
    .waitFor();
  const nextId = await page
    .locator(".vocab-cell-main")
    .nth(1)
    .getAttribute("data-word-id");
  const nextName = (
    await page.locator(".vocab-cell-main").nth(1).getAttribute("aria-label")
  ).replace("学习 ", "");
  await page.locator(".vocab-cell-main").first().click();
  await detail.getByTestId("word-title").waitFor();
  await detail.getByRole("button", { name: "已掌握", exact: true }).click();
  await page
    .getByText("1600 个词条 · 筛选后 1598 个", { exact: true })
    .waitFor();
  await detail
    .locator(".vocab-reader-toolbar")
    .getByRole("button", { name: "下一个词", exact: true })
    .click();
  await detail
    .getByTestId("word-title")
    .filter({ hasText: nextName })
    .waitFor();
  assert.equal(new URL(page.url()).searchParams.get("id"), nextId);
  await detail.getByRole("button", { name: "关闭词条", exact: true }).click();
  await detail.waitFor({ state: "hidden" });
  await page.waitForFunction(
    (id) => document.activeElement?.getAttribute("data-word-id") === id,
    nextId,
  );
  await page.getByRole("combobox", { name: "学习状态", exact: true }).click();
  await page.getByRole("option", { name: "全部状态", exact: true }).click();
  await page.getByRole("button", { name: "筛选", exact: true }).click();
  check(
    "mastering a filtered word preserves next-word navigation and grid focus",
  );
  await page.goto(`${base}/grammar`);
  await page.getByText(/70 个大纲语法块/).waitFor();
  assert.equal(
    await page.locator('.grammar-topic [data-slot="badge"]').count(),
    0,
  );
  await page.locator(".grammar-topic-open").first().click();
  await page.locator(".grammar-reader h2").waitFor();
  assert.equal(
    await page
      .locator(".grammar-reader")
      .getByRole("group", { name: "学习状态", exact: true })
      .getByRole("button")
      .count(),
    2,
  );
  assert.equal(
    await page
      .locator(".grammar-reader")
      .getByRole("button", { name: "学习中", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await page.getByRole("button", { name: "HSK4", exact: true }).click();
  await page.getByText(/94 个大纲语法块/).waitFor();
  await page.locator(".grammar-topic-open").first().click();
  await page.locator(".grammar-reader h2").waitFor();
  const grammarTitle = await page.locator(".grammar-reader h2").innerText();
  await page
    .locator(".grammar-reader")
    .getByRole("button", { name: "收藏", exact: true })
    .click();
  await page
    .locator(".grammar-reader")
    .getByRole("button", { name: "取消收藏", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "HSK5", exact: true }).click();
  await page.getByText(/70 个大纲语法块/).waitFor();
  await page.goto(`${base}/collections`);
  await page.getByRole("button", { name: "累计", exact: true }).click();
  await page.getByRole("link", { name: grammarTitle, exact: true }).click();
  await page
    .locator(".grammar-reader h2")
    .filter({ hasText: grammarTitle })
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "HSK4", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  check("cumulative grammar favorite opens its correct level");
  await page.getByRole("button", { name: "HSK5", exact: true }).click();
  await page
    .locator('button[aria-pressed="true"]')
    .filter({ hasText: /^HSK5$/ })
    .waitFor();
  await page.goto(`${base}/practice?ids=q5-001`);
  await page.getByRole("button", { name: "开始练习", exact: true }).click();
  const prompt = await page.locator(".quiz-prompt").innerText();
  await page.locator(".quiz-option").nth(1).click();
  await page.getByRole("button", { name: "提交答案", exact: true }).click();
  await page.locator(".answer-explanation").waitFor();
  await page.goto(`${base}/collections?tab=mistakes`);
  await page.getByRole("heading", { name: prompt, exact: true }).waitFor();
  await page.getByRole("button", { name: "收藏", exact: true }).last().click();
  await page.getByRole("button", { name: "HSK6", exact: true }).click();
  await page.getByRole("button", { name: "收藏", exact: true }).click();
  await page.getByRole("button", { name: "累计", exact: true }).click();
  await page.getByRole("link", { name: prompt, exact: true }).click();
  await page
    .locator('button[aria-pressed="true"]')
    .filter({ hasText: /^HSK5$/ })
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "HSK5", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  check("attempt, mistake and cross-level question favorite retained");
  assert.equal((await page.request.get(`${base}/flashcards`)).status(), 404);
  check("deleted review route returns 404");
  await page.goto(`${base}/writing`);
  const editor = page.getByRole("textbox", { name: "作文正文", exact: true });
  await editor.fill("这次经历让我认识到，每个人都应该承担保护环境的责任。");
  await page.getByRole("status").filter({ hasText: "已自动保存" }).waitFor();
  await page.reload();
  await editor.waitFor();
  assert.ok((await editor.inputValue()).includes("保护环境"));
  check("writing draft auto-save and reload");
  await page.evaluate(() => {
    window.__hskQaOriginalPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("Test storage quota", "QuotaExceededError");
    };
  });
  const unsaved =
    (await editor.inputValue()) + "保存失败后的新内容也必须保留。";
  await editor.fill(unsaved);
  await page
    .getByRole("status")
    .filter({ hasText: "保存失败，请点击重试" })
    .waitFor();
  await page.getByRole("button", { name: "重试恢复", exact: true }).click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll("button")].some(
      (b) => b.textContent === "HSK5" && !b.disabled,
    ),
  );
  assert.equal(await editor.inputValue(), unsaved);
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = window.__hskQaOriginalPut;
  });
  await page
    .getByRole("button", { name: "保存草稿 / 重试", exact: true })
    .click();
  await page.getByRole("status").filter({ hasText: "已自动保存" }).waitFor();
  await page.reload();
  await editor.waitFor();
  assert.equal(await editor.inputValue(), unsaved);
  check("storage-failure recovery preserves dirty draft before retry save");
  await page.goto(`${base}/settings`);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出个人记录", exact: true }).click();
  const download = await downloadPromise,
    backup = join(output, "qa-backup.json");
  await download.saveAs(backup);
  assert.equal(JSON.parse(await readFile(backup, "utf8")).schemaVersion, 1);
  await page.getByLabel("导入学习备份").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"schemaVersion":999}'),
  });
  await page
    .getByRole("alert")
    .filter({ hasText: "备份版本或格式不受支持" })
    .waitFor();
  await page.getByLabel("导入学习备份").setInputFiles(backup);
  await page
    .getByRole("button", { name: "合并并保留已有内容", exact: true })
    .click();
  await page.getByRole("status").filter({ hasText: "记录已合并" }).waitFor();
  check("real JSON export, invalid import rejection and safe merge");
  const legacy = JSON.parse(await readFile(backup, "utf8"));
  legacy.records["v-2001"] = {
    mastery: "new",
    favorite: true,
    confusing: false,
    note: "旧版笔记：保留",
    updatedAt: new Date().toISOString(),
  };
  legacy.records["g5-001"] = {
    mastery: "familiar",
    favorite: false,
    confusing: false,
    note: "旧语法笔记",
    updatedAt: new Date().toISOString(),
  };
  legacy.sessions["cards-5"] = {
    ids: ["v-2001"],
    index: 0,
    mode: "zh",
    level: 5,
    updatedAt: new Date().toISOString(),
  };
  await page.getByLabel("导入学习备份").setInputFiles({
    name: "legacy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(legacy)),
  });
  await page
    .getByRole("button", { name: "合并并保留已有内容", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "导入预览", exact: true })
    .waitFor({ state: "hidden" });
  await page.getByRole("status").filter({ hasText: "记录已合并" }).waitFor();
  const migratedPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出个人记录", exact: true }).click();
  const migratedDownload = await migratedPromise;
  const migratedFile = join(output, "migrated-backup.json");
  await migratedDownload.saveAs(migratedFile);
  const migrated = JSON.parse(await readFile(migratedFile, "utf8"));
  assert.equal(migrated.records["v-2001"].mastery, "learning");
  assert.equal(migrated.records["v-2001"].note, "旧版笔记：保留");
  assert.equal(migrated.records["v-2001"].favorite, true);
  assert.equal(migrated.records["g5-001"].mastery, "learning");
  assert.equal(migrated.records["v-2132"].mastery, "mastered");
  assert.equal(migrated.sessions["cards-5"], undefined);
  check(
    "legacy backup migrates both old states and preserves notes/favorites/mastery",
  );
  // These actions apply only to this isolated test context, never the user's
  // normal browser profile.
  await page.getByRole("button", { name: "重置个人记录", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "取消", exact: true })
    .click();
  await page.getByRole("button", { name: "重置个人记录", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "确认操作", exact: true })
    .click();
  await page
    .getByRole("status")
    .filter({ hasText: "此浏览器的个人记录已重置" })
    .waitFor();
  await page.getByLabel("导入学习备份").setInputFiles(backup);
  await page
    .getByRole("button", { name: "用备份替换全部记录", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "确认操作", exact: true })
    .click();
  await page
    .getByRole("status")
    .filter({ hasText: "已恢复所选备份" })
    .waitFor();
  await page.goto(`${base}/writing`);
  await page.getByRole("textbox", { name: "作文正文", exact: true }).waitFor();
  assert.ok(
    (
      await page
        .getByRole("textbox", { name: "作文正文", exact: true })
        .inputValue()
    ).includes("保护环境"),
  );
  check("confirmed reset and replacement restore the exported draft");
  for (const [route, title] of [
    ["/", "开始今天的学习"],
    ["/characters", "汉字学习"],
    ["/exams", "考试指南"],
    ["/stats", "学习统计"],
  ]) {
    await page.goto(base + route);
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
    await page.waitForFunction(
      () => document.querySelector("main")?.innerText.length > 80,
    );
    assert.equal(await page.locator('a[href*="flashcards"]').count(), 0);
    if (route === "/characters") {
      await page.locator(".character-tile").first().waitFor();
      assert.equal(
        await page.locator('.character-grid [data-slot="badge"]').count(),
        0,
      );
      await page.locator(".character-tile").first().click();
      const dialog = page.getByRole("dialog");
      assert.equal(
        await dialog
          .getByRole("group", { name: "学习状态", exact: true })
          .getByRole("button")
          .count(),
        2,
      );
      assert.equal(
        await dialog
          .getByRole("button", { name: "学习中", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      await page.keyboard.press("Escape");
    }
  }
  check("remaining primary modules render meaningful content");
  await page.goto(`${base}/vocabulary`);
  await page.getByTestId("word-cell").first().waitFor();
  await page.getByRole("button", { name: "本级", exact: true }).click();
  await page
    .getByText("1600 个词条 · 筛选后 1600 个", { exact: true })
    .waitFor();
  await page.screenshot({
    path: join(output, "desktop.png"),
    fullPage: false,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(
    () =>
      document.querySelector(".vocab-grid-row")?.style.gridTemplateColumns ===
        "repeat(2, minmax(0px, 1fr))" ||
      document.querySelector(".vocab-grid-row")?.style.gridTemplateColumns ===
        "repeat(2, minmax(0, 1fr))",
  );
  await page.screenshot({
    path: join(output, "mobile.png"),
    fullPage: false,
    animations: "disabled",
  });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
    false,
  );
  await page.locator(".vocab-cell-main").first().click();
  await detail.getByTestId("word-title").waitFor();
  const mobileReaderBox = await detail.boundingBox();
  assert.ok(
    mobileReaderBox.x >= 0 &&
      mobileReaderBox.x + mobileReaderBox.width <= 390 &&
      mobileReaderBox.height <= 824,
  );
  assert.equal(
    await detail.evaluate((el) => el.scrollWidth > el.clientWidth),
    false,
  );
  await page.screenshot({
    path: join(output, "mobile-reader.png"),
    fullPage: false,
    animations: "disabled",
  });
  await detail
    .locator(".vocab-reader-toolbar")
    .getByRole("button", { name: "下一个词", exact: true })
    .click();
  await detail
    .locator(".vocab-reader-position")
    .filter({ hasText: "2 / 1600" })
    .waitFor();
  await detail.getByRole("button", { name: "关闭词条", exact: true }).click();
  await detail.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "打开学习导航", exact: true }).click();
  assert.equal(
    await page
      .getByRole("dialog")
      .getByRole("link", { name: "自由复习", exact: true })
      .count(),
    0,
  );
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "写作", exact: true })
    .click();
  await page.getByRole("textbox", { name: "作文正文", exact: true }).waitFor();
  check("mobile layout, navigation and writing");
  assert.deepEqual(errors, []);
  check("no browser runtime or console errors");
  console.log(`Browser verification passed. Evidence: ${output}`);
} catch (error) {
  report.failure = error.message;
  await page
    .screenshot({
      path: join(output, "failure.png"),
      fullPage: false,
      animations: "disabled",
    })
    .catch(() => {});
  throw error;
} finally {
  await writeFile(
    join(output, "verification.json"),
    JSON.stringify(report, null, 2),
  );
  await browser.close();
}
