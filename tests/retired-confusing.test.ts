import test from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_RECORD,
  emptyProgress,
  validateBackup,
  mergeBackup,
} from "../lib/progress-core";

test("current records no longer require or export a confusing flag", () => {
  const backup = {
    ...emptyProgress(),
    records: {
      "v-2005": {
        mastery: "mastered",
        favorite: true,
        note: "我的笔记 ไทย",
        updatedAt: "2026-12-05T00:00:00Z",
      },
    },
  };
  assert.deepEqual(validateBackup(backup).records, backup.records);
  assert.equal(Object.hasOwn(EMPTY_RECORD, "confusing"), false);
});

test("legacy confusing flags are discarded without mutating backups or losing unrelated learning records", () => {
  const legacy = {
    ...emptyProgress(),
    records: {
      "v-2005": {
        mastery: "mastered",
        favorite: true,
        confusing: true,
        note: "旧笔记 ไทย",
        updatedAt: "2026-12-05T00:00:00Z",
      },
      "g5-001": {
        mastery: "learning",
        favorite: false,
        confusing: false,
        note: "语法笔记",
        updatedAt: "2026-12-05T00:00:00Z",
      },
    },
    drafts: {
      "w5-1": {
        text: "作文草稿",
        taskId: "w5-1",
        level: 5,
        elapsed: 30,
        updatedAt: "2026-12-05T00:00:00Z",
      },
    },
  };
  const normalized = validateBackup(legacy);
  assert.deepEqual(normalized.records["v-2005"], {
    mastery: "mastered",
    favorite: true,
    note: "旧笔记 ไทย",
    updatedAt: "2026-12-05T00:00:00Z",
  });
  assert.equal(Object.hasOwn(normalized.records["g5-001"], "confusing"), false);
  assert.deepEqual(normalized.drafts, legacy.drafts);
  assert.equal(legacy.records["v-2005"].confusing, true);
  const incoming = emptyProgress();
  const merged = mergeBackup(normalized, incoming, "merge");
  assert.deepEqual(merged.records, normalized.records);
  assert.equal(
    Object.hasOwn(
      mergeBackup(emptyProgress(), normalized, "replace").records["v-2005"],
      "confusing",
    ),
    false,
  );
});
