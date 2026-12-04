import test from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_RECORD,
  emptyProgress,
  validateBackup,
  mergeBackup,
  masteryCounts,
} from "../lib/progress-core";
import type { ProgressDocument } from "../lib/types";

test("all untouched items start learning and statistics expose only two states", () => {
  assert.equal(EMPTY_RECORD.mastery, "learning");
  assert.deepEqual(masteryCounts([{ id: "a" }, { id: "b" }], {}), {
    learning: 2,
    mastered: 0,
    total: 2,
  });
});
test("legacy backups migrate old states without changing notes, favorites or mastery", () => {
  const legacy = {
    ...emptyProgress(),
    records: {
      a: {
        ...EMPTY_RECORD,
        mastery: "new",
        favorite: true,
        note: "我的笔记 / ไทย",
      },
      b: { ...EMPTY_RECORD, mastery: "familiar", confusing: true },
      c: { ...EMPTY_RECORD, mastery: "mastered" },
    },
    sessions: {
      "cards-5": {
        ids: ["a", "b"],
        index: 1,
        mode: "en",
        level: 5,
        updatedAt: "2026-12-04T00:00:00Z",
      },
      "vocab-5": {
        ids: ["b"],
        index: 0,
        mode: "vocabulary",
        level: 5,
        updatedAt: "2026-12-04T00:00:00Z",
      },
    },
  };
  const restored = validateBackup(legacy);
  assert.equal(restored.records.a.mastery, "learning");
  assert.equal(restored.records.b.mastery, "learning");
  assert.equal(restored.records.c.mastery, "mastered");
  assert.equal(restored.records.a.note, "我的笔记 / ไทย");
  assert.equal(restored.records.a.favorite, true);
  assert.equal(Object.hasOwn(restored.records.b, "confusing"), false);
  assert.deepEqual(Object.keys(restored.sessions), ["vocab-5"]);
  assert.equal(legacy.records.a.mastery, "new");
});
test("merging a legacy current document normalizes retained older states", () => {
  const legacy = {
    ...emptyProgress(),
    records: {
      a: {
        ...EMPTY_RECORD,
        mastery: "familiar",
        note: "保留的笔记",
        updatedAt: "2026-12-04T02:00:00Z",
      },
    },
  };
  const incoming = emptyProgress();
  incoming.records.b = { ...EMPTY_RECORD, mastery: "mastered" };
  const merged = mergeBackup(
    legacy as unknown as ProgressDocument,
    incoming,
    "merge",
  );
  assert.equal(merged.records.a.mastery, "learning");
  assert.equal(merged.records.a.note, "保留的笔记");
  assert.equal(merged.records.b.mastery, "mastered");
});
