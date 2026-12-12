import test from "node:test";
import assert from "node:assert/strict";
import { StudyClock, studyContextForPath } from "../lib/study-clock";

function fixture(generation?: number) {
  let time = Date.parse("2026-12-12T00:00:00.000Z"),
    id = 0;
  const clock = new StudyClock({
    generation,
    now: () => time,
    createId: () => `interval-${++id}`,
  });
  clock.setContext({ module: "vocabulary", level: 5 });
  clock.setPresence(true, true);
  const advance = (seconds: number) => {
    time += seconds * 1000;
    return clock.tick();
  };
  return { clock, advance };
}

test("checkpoints extend the same interval rather than adding elapsed durations twice", () => {
  const { clock, advance } = fixture();
  advance(10);
  assert.deepEqual(clock.checkpoint(), [
    {
      id: "interval-1",
      module: "vocabulary",
      level: 5,
      startedAt: "2026-12-12T00:00:00.000Z",
      endedAt: "2026-12-12T00:00:10.000Z",
    },
  ]);
  advance(10);
  assert.equal(clock.checkpoint()[0].endedAt, "2026-12-12T00:00:20.000Z");
  assert.deepEqual(clock.checkpoint(), []);
});

test("hidden and unfocused pages end intervals and focus resumes with a new ID", () => {
  const { clock, advance } = fixture();
  advance(5);
  clock.setPresence(false, true);
  advance(10);
  assert.equal(clock.checkpoint()[0].endedAt, "2026-12-12T00:00:05.000Z");
  clock.setPresence(true, false);
  advance(5);
  assert.deepEqual(clock.checkpoint(), []);
  clock.setPresence(true, true);
  advance(5);
  assert.equal(clock.checkpoint()[0].startedAt, "2026-12-12T00:00:20.000Z");
});

test("idle cutoff is exactly 120 seconds after interaction, even between ticks", () => {
  const { clock, advance } = fixture();
  advance(3);
  clock.interact();
  for (let i = 0; i < 23; i++) advance(5);
  advance(10);
  assert.equal(clock.checkpoint()[0].endedAt, "2026-12-12T00:02:03.000Z");
  advance(5);
  assert.deepEqual(clock.checkpoint(), []);
  clock.interact();
  advance(5);
  assert.equal(clock.checkpoint()[0].startedAt, "2026-12-12T00:02:13.000Z");
});

test("a late tick excludes the sleep gap and waits for input before resuming", () => {
  const { clock, advance } = fixture();
  advance(5);
  advance(60);
  assert.equal(clock.checkpoint()[0].endedAt, "2026-12-12T00:00:05.000Z");
  advance(5);
  assert.deepEqual(clock.checkpoint(), []);
  clock.interact();
  advance(5);
  assert.equal(clock.checkpoint()[0].startedAt, "2026-12-12T00:01:10.000Z");
});

test("a focus event after a sleep gap resumes even if visibility flags stayed true", () => {
  const { clock, advance } = fixture();
  advance(5);
  advance(60);
  clock.checkpoint();
  clock.setPresence(true, true);
  advance(5);
  assert.equal(clock.checkpoint()[0]?.startedAt, "2026-12-12T00:01:05.000Z");
});

test("module and level changes create distinct interval identities", () => {
  const { clock, advance } = fixture();
  advance(5);
  clock.setContext({ module: "grammar", level: 6 });
  advance(5);
  assert.deepEqual(
    clock.checkpoint().map((row) => [row.id, row.module, row.level]),
    [
      ["interval-1", "vocabulary", 5],
      ["interval-2", "grammar", 6],
    ],
  );
  clock.setContext(null);
  advance(5);
  assert.deepEqual(clock.checkpoint(), []);
});

test("continuous activity rotates intervals at 30 minutes without overlap", () => {
  const { clock, advance } = fixture();
  for (let i = 0; i < 361; i++) {
    clock.interact();
    advance(5);
  }
  const rows = clock.checkpoint();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].endedAt, "2026-12-12T00:30:00.000Z");
  assert.equal(rows[1].startedAt, "2026-12-12T00:30:00.000Z");
  assert.equal(rows[1].endedAt, "2026-12-12T00:30:05.000Z");
});

test("stopping for logout saves the final checkpoint and pauses until further interaction", () => {
  const { clock, advance } = fixture();
  advance(5);
  clock.stop();
  assert.equal(clock.checkpoint().length, 1);
  advance(10);
  assert.deepEqual(clock.checkpoint(), []);
  clock.interact();
  advance(5);
  assert.equal(clock.checkpoint()[0].startedAt, "2026-12-12T00:00:15.000Z");
});

test("only learning modules are timed and idioms have no HSK level", () => {
  assert.deepEqual(studyContextForPath("/idioms/item", 6), {
    module: "idioms",
    level: null,
  });
  assert.deepEqual(studyContextForPath("/practice", 4), {
    module: "practice",
    level: 4,
  });
  for (const path of [
    "/",
    "/settings",
    "/account",
    "/stats",
    "/search",
    "/vocabulary-other",
  ])
    assert.equal(studyContextForPath(path, 5), null);
});

test("resetting a generation discards pending history and resumes with a fresh identity at the reset time", () => {
  const { clock, advance } = fixture(3);
  advance(5);
  assert.equal(clock.checkpoint()[0].generation, 3);
  advance(5);
  clock.setContext({ module: "grammar", level: 6 });
  advance(5);
  clock.resetGeneration(4);
  assert.deepEqual(clock.checkpoint(), []);
  advance(5);
  assert.deepEqual(clock.checkpoint(), [
    {
      id: "interval-3",
      generation: 4,
      module: "grammar",
      level: 6,
      startedAt: "2026-12-12T00:00:15.000Z",
      endedAt: "2026-12-12T00:00:20.000Z",
    },
  ]);
  clock.resetGeneration(3);
  clock.resetGeneration(4);
  advance(5);
  assert.equal(clock.checkpoint()[0].id, "interval-3");
});
