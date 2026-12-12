import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregateStudyTime,
  getStudyTimeRange,
} from "../lib/study-time-aggregation";
import type { LearningInterval, StudyModule } from "../lib/study-time-types";

function interval(
  id: string,
  startedAt: string,
  endedAt: string,
  module: StudyModule = "vocabulary",
): LearningInterval {
  return { id, startedAt, endedAt, module, level: 5 };
}

test("browser timezone splits real durations across local midnight and clips the range", () => {
  const range = getStudyTimeRange(
    "Asia/Shanghai",
    7,
    Date.parse("2026-12-12T10:00:00Z"),
  );
  assert.equal(new Date(range.start).toISOString(), "2026-12-05T16:00:00.000Z");
  const result = aggregateStudyTime(
    [
      interval("midnight", "2026-12-11T15:59:30Z", "2026-12-11T16:00:30Z"),
      interval("outside", "2026-12-05T15:59:00Z", "2026-12-05T16:01:00Z"),
      interval("future", "2026-12-12T09:59:30Z", "2026-12-12T10:00:30Z"),
    ],
    range,
  );
  assert.deepEqual(result.days.slice(-2), [
    { date: "2026-12-11", seconds: 30 },
    { date: "2026-12-12", seconds: 60 },
  ]);
  assert.equal(result.days[0].seconds, 60);
  assert.equal(result.totalSeconds, 150);
  assert.equal(result.todaySeconds, 60);
});

test("overlapping devices and modules form one union, attributing to earliest start deterministically", () => {
  const range = getStudyTimeRange("UTC", 7, Date.parse("2026-12-12T12:00:00Z"));
  const input = [
    interval("c", "2026-12-12T10:00:15Z", "2026-12-12T10:00:45Z", "writing"),
    interval("b", "2026-12-12T10:00:05Z", "2026-12-12T10:00:30Z", "grammar"),
    interval("a", "2026-12-12T10:00:00Z", "2026-12-12T10:00:20Z"),
    interval(
      "nested",
      "2026-12-12T10:00:01Z",
      "2026-12-12T10:00:02Z",
      "practice",
    ),
  ];
  const result = aggregateStudyTime(input, range);
  assert.equal(result.totalSeconds, 45);
  assert.deepEqual(
    result.modules.filter((m) => m.seconds),
    [
      { module: "vocabulary", seconds: 20 },
      { module: "grammar", seconds: 10 },
      { module: "writing", seconds: 15 },
    ],
  );
  assert.deepEqual(aggregateStudyTime([...input].reverse(), range), result);
  assert.equal(
    result.modules.reduce((sum, m) => sum + m.seconds, 0),
    result.totalSeconds,
  );
});

test("equal-start overlaps use stable ID as a deterministic attribution tie break", () => {
  const range = getStudyTimeRange("UTC", 7, Date.parse("2026-12-12T12:00:00Z"));
  const result = aggregateStudyTime(
    [
      interval("b", "2026-12-12T10:00:00Z", "2026-12-12T10:00:30Z", "grammar"),
      interval("a", "2026-12-12T10:00:00Z", "2026-12-12T10:00:20Z"),
    ],
    range,
  );
  assert.deepEqual(
    result.modules.filter((m) => m.seconds),
    [
      { module: "vocabulary", seconds: 20 },
      { module: "grammar", seconds: 10 },
    ],
  );
});

test("DST spring and autumn boundaries count elapsed UTC time rather than wall-clock labels", () => {
  for (const fixture of [
    {
      now: "2026-03-09T12:00:00Z",
      start: "2026-03-08T06:30:00Z",
      end: "2026-03-08T07:30:00Z",
      date: "2026-03-08",
      seconds: 3600,
    },
    {
      now: "2026-11-02T12:00:00Z",
      start: "2026-11-01T05:30:00Z",
      end: "2026-11-01T07:30:00Z",
      date: "2026-11-01",
      seconds: 7200,
    },
  ]) {
    const result = aggregateStudyTime(
      [interval("dst", fixture.start, fixture.end)],
      getStudyTimeRange("America/New_York", 7, Date.parse(fixture.now)),
    );
    assert.equal(
      result.days.find((d) => d.date === fixture.date)?.seconds,
      fixture.seconds,
    );
    assert.equal(result.totalSeconds, fixture.seconds);
  }
  const spring = getStudyTimeRange(
    "America/New_York",
    7,
    Date.parse("2026-03-08T23:30:00Z"),
  );
  assert.equal(
    new Date(spring.days.at(-1)!.start).toISOString(),
    "2026-03-08T05:00:00.000Z",
  );
  assert.equal(
    new Date(spring.days.at(-1)!.end).toISOString(),
    "2026-03-09T04:00:00.000Z",
  );
});

test("invalid overview ranges fail clearly, while empty dates remain present", () => {
  for (const [zone, days] of [
    ["Not/AZone", 7],
    ["UTC", 400],
    ["UTC", 0],
  ] as const) {
    assert.throws(() => getStudyTimeRange(zone, days, Date.now()));
  }
  const result = aggregateStudyTime(
    [],
    getStudyTimeRange("UTC", 30, Date.parse("2026-12-12T12:00:00Z")),
  );
  assert.equal(result.days.length, 30);
  assert.equal(result.totalSeconds, 0);
  assert.equal(result.todaySeconds, 0);
});
