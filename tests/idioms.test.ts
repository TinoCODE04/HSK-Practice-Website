import test from "node:test";
import assert from "node:assert/strict";
import {
  loadIdioms,
  idiomId,
  idiomSearchText,
  validateIdiomTranslation,
} from "../scripts/idiom-data.mjs";
import { normalizeSearch } from "../lib/progress-core";
import { filterIdioms, idiomNeighbors } from "../lib/idiom-learning";
import type { LocalRecord } from "../lib/types";
import {
  readNoteDraft,
  writeNoteDraft,
  acknowledgeNoteDraft,
} from "../lib/note-drafts";
test("idiom imports reject missing languages and translations attached to changed Chinese sentences", () => {
  const raw = {
    term: "一举两得",
    examples: [{ text: "一次完成两件事，真是一举两得。" }],
  };
  const translation = {
    definition: {
      en: "Achieve two benefits with one action.",
      th: "ทำสิ่งเดียวแล้วได้ประโยชน์สองอย่าง",
    },
    examples: [
      {
        text: raw.examples[0].text,
        en: "Doing two things in one go brings two benefits.",
        th: "ทำสองเรื่องให้เสร็จในครั้งเดียว ได้ประโยชน์สองต่อจริง ๆ",
      },
    ],
  };
  assert.doesNotThrow(() => validateIdiomTranslation(raw, translation));
  assert.throws(
    () =>
      validateIdiomTranslation(raw, {
        ...translation,
        definition: { en: "English only", th: "" },
      }),
    /Missing or stale/,
  );
  assert.throws(
    () =>
      validateIdiomTranslation(raw, {
        ...translation,
        examples: [{ ...translation.examples[0], text: "另一句中文。" }],
      }),
    /Missing or stale/,
  );
});
test("common idioms form a unified, source-tracked catalog with three distinct real-use scenarios each", async () => {
  const rows = await loadIdioms();
  assert.ok(rows.length >= 120);
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  for (const row of rows) {
    assert.equal(row.id, idiomId(row.term));
    assert.equal("level" in row, false);
    assert.ok(
      row.pinyin &&
        row.definition.length >= 12 &&
        row.usage.length >= 10 &&
        row.caution.length >= 8,
      row.term,
    );
    assert.ok(
      row.collocations.length >= 2 && row.sources.length >= 1,
      row.term,
    );
    assert.match(row.definitionEn, /[a-zA-Z]{3}/, row.term);
    assert.match(row.definitionTh, /[\u0e00-\u0e7f]/, row.term);
    assert.equal(row.examples.length, 3, row.term);
    assert.equal(new Set(row.examples.map((e) => e.text)).size, 3, row.term);
    for (const e of row.examples) {
      assert.ok(
        e.text.includes(row.term) && e.scene && e.explanation.length >= 6,
        row.term,
      );
      assert.doesNotMatch(e.text, /[\u0e00-\u0e7f]|[a-zA-Z]{2,}/u);
      assert.match(e.en, /[a-zA-Z]{3}/, row.term);
      assert.match(e.th, /[\u0e00-\u0e7f]/, row.term);
    }
    assert.ok(row.sources.every((s) => s.id && s.relation));
  }
  const sample = rows.find((r) => r.term === "自相矛盾")!;
  assert.ok(
    sample.sources.some(
      (s) =>
        s.id === "official-hsk6-legacy-sample" &&
        s.relation === "sample-option",
    ),
  );
  assert.ok(
    idiomSearchText(rows.find((r) => r.term === "一举两得")!).includes(
      normalizeSearch("yijuliangde"),
    ),
  );
});

test("idiom filters use personal records and navigation remains valid when the current entry leaves a filter", async () => {
  const rows = (await loadIdioms()).slice(0, 4);
  const record: LocalRecord = {
    mastery: "mastered",
    favorite: true,
    note: "学习心得",
    updatedAt: "2026-12-06T00:00:00Z",
  };
  const records = { [rows[1].id]: record };
  assert.deepEqual(
    filterIdioms(rows, records, "全部", "mastered").map((r) => r.id),
    [rows[1].id],
  );
  assert.equal(filterIdioms(rows, records, "全部", "learning").length, 3);
  assert.equal(filterIdioms(rows, records, "全部", "favorites").length, 1);
  assert.equal(filterIdioms(rows, records, "全部", "notes").length, 1);
  assert.equal(filterIdioms(rows, records, "不存在的分类", "all").length, 0);
  const neighbors = idiomNeighbors(
    filterIdioms(rows, records, "全部", "learning"),
    rows[1].id,
    rows[1].order,
  );
  assert.equal(neighbors.index, -1);
  assert.equal(neighbors.previous?.id, rows[0].id);
  assert.equal(neighbors.next?.id, rows[2].id);
  assert.equal(idiomNeighbors([], rows[1].id, rows[1].order).next, undefined);
});

test("unsaved idiom note drafts survive editor unmount and an older successful save cannot erase newer typing", () => {
  writeNoteDraft("idiom-test", "第一版", "原笔记");
  assert.equal(readNoteDraft("idiom-test"), "第一版");
  writeNoteDraft("idiom-test", "更新的草稿", "原笔记");
  acknowledgeNoteDraft("idiom-test", "第一版");
  assert.equal(readNoteDraft("idiom-test"), "更新的草稿");
  acknowledgeNoteDraft("idiom-test", "更新的草稿");
  assert.equal(readNoteDraft("idiom-test"), undefined);
});
