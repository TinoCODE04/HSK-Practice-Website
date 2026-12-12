import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chartMaximum,
  continueVocabulary,
  durationParts,
  durationText,
} from "../lib/dashboard";
test("durations never invent a completed minute and keep hours readable", () => {
  assert.deepEqual(durationParts(0), { value: 0, unit: "分钟" });
  assert.deepEqual(durationParts(42), { value: 42, unit: "秒" });
  assert.deepEqual(durationParts(119), { value: 1, unit: "分钟" });
  assert.equal(durationText(7320), "2 小时 2 分钟");
  assert.equal(durationText(-1), "0 分钟");
  assert.ok(chartMaximum([0, 7000]) >= 7000 / 60);
});
test("continue learning resumes the actual reader position, not the first word", () => {
  assert.equal(continueVocabulary(), "/vocabulary");
  assert.equal(
    continueVocabulary({
      ids: ["v5-1", "v5-2"],
      index: 1,
      level: 5,
      mode: "vocabulary",
      updatedAt: "",
    }),
    "/vocabulary?id=v5-2",
  );
});
