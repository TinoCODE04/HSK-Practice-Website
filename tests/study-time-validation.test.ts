import test from "node:test";
import assert from "node:assert/strict";
import {
  StudyTimeValidationError,
  validateLearningInterval,
  validateLearningTimeBackup,
} from "../lib/study-time-validation";

const now = Date.parse("2026-12-12T12:00:00.000Z");
const interval = {
  id: "session-a",
  module: "vocabulary",
  level: 5,
  startedAt: "2026-12-12T10:00:00Z",
  endedAt: "2026-12-12T10:01:30Z",
};

test("learning intervals normalize UTC and preserve valid historical learning", () => {
  assert.deepEqual(validateLearningInterval(interval, now), {
    ...interval,
    startedAt: "2026-12-12T10:00:00.000Z",
    endedAt: "2026-12-12T10:01:30.000Z",
  });
  assert.equal(
    validateLearningInterval(
      {
        ...interval,
        startedAt: "2001-01-01T00:00:00Z",
        endedAt: "2001-01-01T00:00:05Z",
      },
      now,
    ).endedAt,
    "2001-01-01T00:00:05.000Z",
  );
  assert.equal(
    validateLearningInterval({ ...interval, level: null }, now).level,
    null,
  );
});

test("learning intervals reject reversed, excessive, future, invalid calendar and untyped metadata", () => {
  for (const change of [
    { id: "" },
    { id: "x".repeat(129) },
    { id: "<script>" },
    { module: "home" },
    { level: "5" },
    { level: 3 },
    { startedAt: "2026-12-12T10:00:00" },
    { startedAt: "2026-02-30T10:00:00Z" },
    { endedAt: "2026-12-12T09:00:00Z" },
    { endedAt: "2026-12-12T10:00:00Z" },
    { startedAt: "2026-12-12T00:00:00Z", endedAt: "2026-12-12T06:00:00.001Z" },
    { endedAt: "2026-12-12T12:01:00.001Z" },
  ]) {
    assert.throws(
      () => validateLearningInterval({ ...interval, ...change }, now),
      StudyTimeValidationError,
    );
  }
  assert.doesNotThrow(() =>
    validateLearningInterval(
      { ...interval, endedAt: "2026-12-12T12:01:00Z" },
      now,
    ),
  );
  assert.doesNotThrow(() =>
    validateLearningInterval(
      {
        ...interval,
        startedAt: "2026-12-12T00:00:00Z",
        endedAt: "2026-12-12T06:00:00Z",
      },
      now,
    ),
  );
});

test("backup rejects wrong versions, excessive intervals and conflicting duplicate identity", () => {
  for (const value of [
    null,
    [],
    {},
    { version: 2, intervals: [] },
    { version: 1, intervals: {} },
    { version: 1, intervals: Array(100001).fill(interval) },
    { version: 1, intervals: [interval, { ...interval, module: "grammar" }] },
  ])
    assert.throws(
      () => validateLearningTimeBackup(value, now),
      StudyTimeValidationError,
    );
});

test("backup deduplicates stable checkpoints with the latest end without mutating input", () => {
  const input = {
    version: 1,
    intervals: [
      interval,
      { ...interval, endedAt: "2026-12-12T10:02:00Z" },
      interval,
    ],
  };
  const result = validateLearningTimeBackup(input, now);
  assert.equal(result.intervals.length, 1);
  assert.equal(result.intervals[0].endedAt, "2026-12-12T10:02:00.000Z");
  assert.equal(input.intervals.length, 3);
  assert.equal(input.intervals[0].endedAt, "2026-12-12T10:01:30Z");
});
