import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyProgress,
  validateBackup,
  mergeBackup,
} from "../lib/progress-core";
import {
  filterPractice,
  commitPractice,
  validPracticeSession,
} from "../lib/practice-core";
import type { PracticeSession, QuestionSummary } from "../lib/types";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { loadProgress, updateProgress } from "../lib/local-store";

const session: PracticeSession = {
  id: "practice-test",
  level: 5,
  questionIds: ["a", "b"],
  index: 1,
  answers: { a: 2, b: [1, 0] },
  attemptIds: { a: "attempt-a" },
  elapsed: 25,
  timed: true,
  completed: false,
  createdAt: "2026-12-05T01:00:00Z",
  updatedAt: "2026-12-05T01:01:00Z",
};
test("practice survives backup validation/merge without accepting malformed answers", () => {
  const p = emptyProgress();
  p.practiceSessions = { [session.id]: session };
  assert.deepEqual(validateBackup(p).practiceSessions?.[session.id], session);
  assert.deepEqual(
    mergeBackup(emptyProgress(), p, "merge").practiceSessions?.[session.id],
    session,
  );
  assert.deepEqual(validateBackup(emptyProgress()).practiceSessions, {});
  assert.equal(validPracticeSession({ ...session, index: 2 }), false);
  assert.equal(
    validPracticeSession({ ...session, answers: { outside: 2 } }),
    false,
  );
  assert.equal(
    validPracticeSession({ ...session, answers: { a: [0, 0] } }),
    false,
  );
  assert.throws(() =>
    validateBackup({
      ...p,
      practiceSessions: { bad: { ...session, elapsed: -1 } },
    }),
  );
});
test("answer and practice state commit together; retry cannot duplicate an attempt", () => {
  const a = {
    id: "attempt-a",
    questionId: "a",
    level: 5,
    type: "grammar",
    answer: 2,
    correct: true,
    at: session.updatedAt,
  };
  const once = commitPractice(emptyProgress(), session, a);
  const twice = commitPractice(once, session, a);
  assert.equal(twice.attempts.length, 1);
  assert.equal(twice.practiceSessions?.[session.id].index, 1);
  assert.equal(twice.attempts[0].questionId, "a");
});
test("failed IndexedDB submission leaves no partial attempt; retry persists both exactly once", async () => {
  Object.defineProperty(globalThis, "indexedDB", {
    value: new IDBFactory(),
    configurable: true,
  });
  const a = {
    id: "attempt-a",
    questionId: "a",
    level: 5,
    type: "grammar",
    answer: 2,
    correct: true,
    at: session.updatedAt,
  };
  const original = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function () {
    throw new DOMException("Test full storage", "QuotaExceededError");
  };
  try {
    await assert.rejects(updateProgress((p) => commitPractice(p, session, a)));
  } finally {
    IDBObjectStore.prototype.put = original;
  }
  assert.equal((await loadProgress()).attempts.length, 0);
  assert.equal(
    Object.keys((await loadProgress()).practiceSessions ?? {}).length,
    0,
  );
  await updateProgress((p) => commitPractice(p, session, a));
  await updateProgress((p) => commitPractice(p, session, a));
  const loaded = await loadProgress();
  assert.equal(loaded.attempts.length, 1);
  assert.equal(loaded.practiceSessions?.[session.id].index, 1);
});
test("stale-window checkpoints cannot erase submitted facts, completion or higher elapsed time", () => {
  const blank: PracticeSession = {
    ...session,
    index: 0,
    answers: {},
    attemptIds: {},
    completed: false,
    elapsed: 0,
  };
  const a = {
    id: "attempt-a",
    questionId: "a",
    level: 5,
    type: "grammar",
    answer: 2,
    correct: true,
    at: session.updatedAt,
  };
  const b = {
    id: "attempt-b",
    questionId: "b",
    level: 5,
    type: "grammar",
    answer: 1,
    correct: false,
    at: session.updatedAt,
  };
  const done: PracticeSession = {
    ...session,
    answers: { a: 2, b: 1 },
    attemptIds: { a: a.id, b: b.id },
    completed: true,
    elapsed: 40,
  };
  const p = commitPractice(
    commitPractice(emptyProgress(), session, a),
    done,
    b,
  );
  const after = commitPractice(p, {
    ...blank,
    updatedAt: "2026-12-05T01:03:00Z",
  });
  const restored = after.practiceSessions![session.id];
  assert.equal(restored.completed, true);
  assert.equal(restored.elapsed, 40);
  assert.deepEqual(restored.answers, { a: 2, b: 1 });
  assert.deepEqual(restored.attemptIds, { a: a.id, b: b.id });
  const mismatch = commitPractice(
    after,
    { ...done, answers: { a: 0, b: 1 } },
    { ...a, answer: 0, correct: false },
  );
  assert.equal(mismatch.attempts.length, 2);
  assert.equal(mismatch.practiceSessions![session.id].answers.a, 2);
  const imported = mergeBackup(
    after,
    {
      ...emptyProgress(),
      practiceSessions: {
        [session.id]: { ...blank, updatedAt: "2026-12-05T01:04:00Z" },
      },
    },
    "merge",
  );
  assert.deepEqual(
    imported.practiceSessions![session.id].attemptIds,
    restored.attemptIds,
  );
  const conflicting = mergeBackup(
    after,
    {
      ...emptyProgress(),
      attempts: [{ ...a, answer: 0, correct: false }],
      practiceSessions: {
        [session.id]: {
          ...session,
          answers: { a: 0 },
          attemptIds: { a: a.id },
        },
      },
    },
    "merge",
  );
  assert.equal(conflicting.practiceSessions![session.id].answers.a, 2);
  assert.equal(conflicting.attempts.find((x) => x.id === a.id)!.answer, 2);
});
test("checkpoint timestamps do not overwrite newer unsubmitted choices or position", () => {
  const old: PracticeSession = {
    ...session,
    index: 0,
    answers: { a: 0 },
    attemptIds: {},
    answerAt: { a: "2026-12-05T01:00:00Z" },
    positionAt: "2026-12-05T01:00:00Z",
  };
  const newer: PracticeSession = {
    ...old,
    index: 1,
    answers: { a: 1 },
    answerAt: { a: "2026-12-05T01:02:00Z" },
    positionAt: "2026-12-05T01:02:00Z",
  };
  const p = commitPractice(emptyProgress(), newer);
  const after = commitPractice(p, {
    ...old,
    updatedAt: "2026-12-05T01:05:00Z",
  });
  assert.equal(after.practiceSessions![session.id].answers.a, 1);
  assert.equal(after.practiceSessions![session.id].index, 1);
});
test("practice filters combine type/domain and latest wrong/favorite/unseen state", () => {
  const bank = [
    {
      id: "a",
      level: 5,
      type: "grammar",
      sourceKind: "original",
      relatedIds: ["g5-001"],
    },
    {
      id: "b",
      level: 5,
      type: "cloze",
      sourceKind: "original",
      relatedIds: [],
    },
    {
      id: "c",
      level: 5,
      type: "sentence_cloze",
      sourceKind: "adapted-sample",
      relatedIds: [],
    },
  ] as QuestionSummary[];
  const p = emptyProgress();
  p.attempts = [
    {
      id: "x",
      questionId: "a",
      level: 5,
      type: "grammar",
      answer: 0,
      correct: false,
      at: "2026-12-04T00:00:00Z",
    },
  ];
  p.records.b = {
    mastery: "learning",
    favorite: true,
    note: "",
    updatedAt: "",
  };
  assert.deepEqual(
    filterPractice(bank, p, { status: "unseen" }).map((q) => q.id),
    ["b", "c"],
  );
  assert.deepEqual(
    filterPractice(bank, p, { status: "mistakes" }).map((q) => q.id),
    ["a"],
  );
  assert.deepEqual(
    filterPractice(bank, p, { domain: "vocabulary", status: "favorite" }).map(
      (q) => q.id,
    ),
    ["b"],
  );
  assert.deepEqual(
    filterPractice(bank, p, {
      domain: "reading",
      source: "adapted-sample",
    }).map((q) => q.id),
    ["c"],
  );
  p.attempts.push({
    ...p.attempts[0],
    id: "y",
    correct: true,
    at: "2026-12-05T00:00:00Z",
  });
  assert.equal(filterPractice(bank, p, { status: "mistakes" }).length, 0);
});
