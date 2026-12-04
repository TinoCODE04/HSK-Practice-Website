import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyProgress,
  validateBackup,
  mergeBackup,
  inScope,
  masteryCounts,
  normalizeSearch,
} from "../lib/progress-core";

test("base and cumulative scopes preserve the official level boundaries", () => {
  const rows = [{ level: 1 }, { level: 4 }, { level: 5 }, { level: 6 }];
  assert.deepEqual(
    rows.filter((r) => inScope(r.level, 5, "base")).map((r) => r.level),
    [5],
  );
  assert.deepEqual(
    rows.filter((r) => inScope(r.level, 5, "cumulative")).map((r) => r.level),
    [1, 4, 5],
  );
});
test("backup roundtrip preserves independent mastery, favorite and Chinese/Thai note", () => {
  const p = emptyProgress();
  p.records["v-2001"] = {
    mastery: "mastered",
    favorite: false,
    note: "รับผิดชอบ，注意搭配",
    updatedAt: "2026-12-04T02:00:00Z",
  };
  const restored = validateBackup(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(restored.records, p.records);
});
test("invalid or future backup fails before existing data changes", () => {
  assert.throws(() => validateBackup({ schemaVersion: 99 }), /版本|格式/);
  const p = emptyProgress();
  assert.throws(
    () =>
      validateBackup({
        ...p,
        records: { x: { mastery: "definitely", note: 12 } },
      }),
    /记录|状态|格式/,
  );
  assert.deepEqual(p.records, {});
});
test("merge preserves newer notes and does not let empty imported note erase writing", () => {
  const current = emptyProgress(),
    incoming = emptyProgress();
  current.records.x = {
    mastery: "learning",
    favorite: true,
    note: "我的笔记",
    updatedAt: "2026-12-04T02:00:00Z",
  };
  incoming.records.x = {
    mastery: "mastered",
    favorite: false,
    note: "",
    updatedAt: "2026-12-04T03:00:00Z",
  };
  const result = mergeBackup(current, incoming, "merge");
  assert.equal(result.records.x.note, "我的笔记");
  assert.equal(result.records.x.mastery, "mastered");
  assert.equal(current.records.x.mastery, "learning");
});
test("mastery statistics ignore records outside the displayed vocabulary set", () => {
  const p = emptyProgress();
  p.records.other = {
    mastery: "mastered",
    favorite: true,
    note: "",
    updatedAt: "",
  };
  assert.deepEqual(masteryCounts([{ id: "v-1" }, { id: "v-2" }], p.records), {
    learning: 2,
    mastered: 0,
    total: 2,
  });
});
test("search folds pinyin tone accents without deleting Thai vowel marks", () => {
  assert.equal(normalizeSearch("chéngdān"), "chengdan");
  assert.equal(normalizeSearch("รับผิดชอบ"), "รับผิดชอบ");
});
test("backup rejects inherited object property names as mastery states", () => {
  for (const mastery of ["__proto__", "constructor", "toString"]) {
    const p = emptyProgress();
    p.records["v-2001"] = {
      mastery: mastery as never,
      favorite: false,
      note: "",
      updatedAt: new Date().toISOString(),
    };
    assert.throws(() => validateBackup(p));
  }
});
