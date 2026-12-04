import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
const base = process.env.HSK_TEST_URL ?? "http://127.0.0.1:3000",
  out = process.env.HSK_QA_DIR ?? join(tmpdir(), "hsk-grammar-rows");
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true }),
  context = await browser.newContext({
    viewport: { width: 1600, height: 1050 },
  }),
  page = await context.newPage(),
  errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const check = (s) => {
  checks.push(s);
  console.log("PASS " + s);
};
try {
  await page.goto(`${base}/grammar`);
  await page.getByText(/70 个大纲语法块/).waitFor();
  const card = page
    .locator(".grammar-topic")
    .filter({ has: page.locator("strong", { hasText: /^彼此、如此、本$/ }) });
  await card.waitFor();
  assert.equal(await page.locator(".grammar-topic-preview").count(), 0);
  await page.screenshot({
    path: join(out, "desktop-rows.png"),
    animations: "disabled",
  });
  check("directory uses original syllabus content rows as blocks");
  await card.locator(".grammar-topic-open").click();
  await page.locator(".grammar-lesson").last().waitFor();
  assert.equal(await page.locator(".grammar-lesson").count(), 3);
  for (const lesson of await page.locator(".grammar-lesson").all()) {
    assert.equal(await lesson.locator(".example").count(), 3);
    assert.equal(await lesson.locator("[lang=en]").count(), 4);
    assert.equal(await lesson.locator("[lang=th]").count(), 4);
  }
  assert.equal(
    await page.locator(".grammar-reader h2").innerText(),
    "彼此、如此、本",
  );
  await page.screenshot({
    path: join(out, "desktop-block.png"),
    animations: "disabled",
  });
  check(
    "彼此、如此、本 each display their own explanation and three trilingual examples together",
  );
  await page.getByRole("button", { name: "语法目录", exact: true }).click();
  await page
    .locator(".grammar-topic strong")
    .filter({ hasText: /^眼$/ })
    .waitFor();
  const eye = page
    .locator(".grammar-topic")
    .filter({ has: page.locator("strong", { hasText: /^眼$/ }) });
  await eye.locator(".grammar-topic-open").click();
  await page.locator(".grammar-lesson").waitFor();
  assert.equal(await page.locator(".grammar-lesson").count(), 1);
  assert.equal(await page.locator(".example").count(), 3);
  const id = new URL(page.url()).searchParams.get("id");
  assert.ok(id.includes("-r-"));
  await page
    .locator(".grammar-reader")
    .getByRole("button", { name: "收藏", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "个人笔记", exact: true })
    .fill("眼：看一下的次数 ทบทวน");
  await page
    .getByRole("textbox", { name: "个人笔记", exact: true })
    .press("Tab");
  await page
    .locator(".note-editor [role=status]")
    .filter({ hasText: "已保存在此浏览器" })
    .waitFor();
  await page.reload();
  await page.locator(".grammar-lesson").waitFor();
  assert.ok(
    (
      await page
        .getByRole("textbox", { name: "个人笔记", exact: true })
        .inputValue()
    ).includes("ทบทวน"),
  );
  assert.equal(
    await page
      .locator(".grammar-reader")
      .getByRole("button", { name: "取消收藏", exact: true })
      .count(),
    1,
  );
  check(
    "separate rows retain independent stable favorites and notes after reload",
  );
  await page.goto(`${base}/collections`);
  await page.getByRole("link", { name: "眼", exact: true }).click();
  await page
    .locator(".grammar-reader h2")
    .filter({ hasText: /^眼$/ })
    .waitFor();
  check("new row favorites reopen the correct row");
  for (const [level, count] of [
    [4, 94],
    [5, 70],
    [6, 50],
  ]) {
    await page
      .getByRole("button", { name: `HSK${level}`, exact: true })
      .click();
    await page.getByText(new RegExp(`${count} 个大纲语法块`)).waitFor();
    const response = await page.request.get(
      `${base}/api/catalog?type=grammar-rows&level=${level}`,
    );
    const rows = (await response.json()).data;
    assert.equal(rows.length, count);
    assert.ok(rows.every((r) => !r.points));
    for (const row of rows) {
      const detail = (
        await (
          await page.request.get(
            `${base}/api/catalog?type=grammar-row&id=${row.id}`,
          )
        ).json()
      ).data;
      assert.ok(detail.points.length);
      assert.ok(detail.points.every((p) => p.examples.length >= 3));
    }
  }
  check(
    "all HSK4/5/6 rows open with every member having at least three examples",
  );
  await page.getByRole("button", { name: "HSK5", exact: true }).click();
  await page.getByText(/70 个大纲语法块/).waitFor();
  await page
    .getByRole("textbox", { name: "搜索语法", exact: true })
    .fill("彼此");
  await page.locator(".grammar-topic").first().waitFor();
  await page.waitForFunction(
    () => document.querySelectorAll(".grammar-topic").length === 1,
  );
  assert.equal(
    await page.locator(".grammar-topic strong").innerText(),
    "彼此、如此、本",
  );
  await page.getByRole("button", { name: "清除", exact: true }).click();
  await page.getByText(/70 个大纲语法块/).waitFor();
  check("search returns the correct complete syllabus row");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: join(out, "mobile-rows.png"),
    animations: "disabled",
  });
  await page
    .locator(".grammar-topic-open")
    .filter({ hasText: "彼此、如此、本" })
    .click();
  await page.locator(".grammar-lesson").last().waitFor();
  assert.equal(await page.locator(".grammar-lesson").count(), 3);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: join(out, "mobile-block.png"),
    animations: "disabled",
  });
  check("mobile blocks and all examples fit the viewport");
  assert.deepEqual(errors, []);
  check("no runtime errors");
} catch (e) {
  await page
    .screenshot({ path: join(out, "failure.png"), animations: "disabled" })
    .catch(() => {});
  throw e;
} finally {
  await writeFile(
    join(out, "rows-verification.json"),
    JSON.stringify({ checks, errors }, null, 2),
  );
  await browser.close();
}
