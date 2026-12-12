import test from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { StudyTimeOutbox, getStudyTimeOutbox } from "../lib/study-time-outbox";
import type { LearningInterval } from "../lib/study-time-types";
import {
  exportLearningTime,
  importLearningTime,
  loadStudyTime,
  postLearningInterval,
  clearLearningTime,
} from "../lib/study-time-client";
import * as studyTimeClient from "../lib/study-time-client";

const interval: LearningInterval = {
  id: "11111111-1111-4111-8111-111111111111",
  module: "grammar",
  level: 5,
  startedAt: "2026-12-12T00:00:00.000Z",
  endedAt: "2026-12-12T00:00:20.000Z",
};
const next = { ...interval, endedAt: "2026-12-12T00:00:40.000Z" };

test("failed sync survives a new outbox instance and only retries the owning account", async () => {
  const indexedDB = new IDBFactory();
  const outbox = new StudyTimeOutbox({ indexedDB });
  await outbox.enqueue("owner-a", interval);
  await outbox.enqueue("owner-b", next);
  await assert.rejects(
    outbox.flush("owner-a", async () => {
      throw new Error("offline");
    }),
    /offline/,
  );
  const reopened = new StudyTimeOutbox({ indexedDB });
  const sent: string[] = [];
  await reopened.flush("owner-b", async (owner, row) => {
    sent.push(owner + ":" + row.endedAt);
  });
  assert.deepEqual(sent, ["owner-b:2026-12-12T00:00:40.000Z"]);
  assert.equal((await reopened.pending("owner-a")).length, 1);
  await reopened.flush("owner-a", async () => {});
  assert.deepEqual(await reopened.pending("owner-a"), []);
});

test("duplicate checkpoints preserve the longest endpoint", async () => {
  const outbox = new StudyTimeOutbox({ indexedDB: new IDBFactory() });
  await outbox.enqueue("owner", next);
  await outbox.enqueue("owner", interval);
  await outbox.enqueue("owner", next);
  assert.deepEqual(await outbox.pending("owner"), [next]);
});

test("acknowledging an old checkpoint does not remove a newer in-flight checkpoint", async () => {
  const outbox = new StudyTimeOutbox({ indexedDB: new IDBFactory() });
  await outbox.enqueue("owner", interval);
  let release!: () => void, started!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  const sending = new Promise<void>((resolve) => {
    started = resolve;
  });
  let calls = 0;
  const flush = outbox.flush("owner", async () => {
    calls++;
    if (calls === 1) {
      started();
      await waiting;
    } else throw new Error("offline again");
  });
  await sending;
  await outbox.enqueue("owner", next);
  release();
  await assert.rejects(flush, /offline again/);
  assert.deepEqual(await outbox.pending("owner"), [next]);
});

test("storage failure retains memory checkpoints and a retry persists them", async () => {
  const indexedDB = new IDBFactory();
  let unavailable = true;
  const outbox = new StudyTimeOutbox({
    indexedDB: () => {
      if (unavailable) throw new Error("storage unavailable");
      return indexedDB;
    },
  });
  await assert.rejects(outbox.enqueue("owner", interval), /storage|保存/);
  unavailable = false;
  await outbox
    .flush("owner", async () => {
      throw new Error("network offline");
    })
    .catch(() => {});
  const reopened = new StudyTimeOutbox({ indexedDB });
  assert.deepEqual(await reopened.pending("owner"), [interval]);
});

test("clearing one account leaves other accounts' pending intervals intact", async () => {
  const outbox = new StudyTimeOutbox({ indexedDB: new IDBFactory() });
  await outbox.enqueue("owner-a", interval);
  await outbox.enqueue("owner-b", next);
  await outbox.clear("owner-a");
  assert.deepEqual(await outbox.pending("owner-a"), []);
  assert.deepEqual(await outbox.pending("owner-b"), [next]);
});

test("the client rejects another account's export and keeps the interval on mismatched acknowledgement", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      userId: "different-owner",
      learningTime: { version: 1, intervals: [interval] },
    }),
  );
  await assert.rejects(exportLearningTime("owner"), /账号|帐|账户/);
  const outbox = new StudyTimeOutbox({ indexedDB: new IDBFactory() });
  await outbox.enqueue("owner", interval);
  await assert.rejects(
    outbox.flush("owner", postLearningInterval),
    /账号|帐|账户/,
  );
  assert.deepEqual(await outbox.pending("owner"), [interval]);
});

test("the client posts the stable interval with owner precondition and pagehide keepalive", async (t) => {
  let sent: RequestInit | undefined;
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      assert.equal(url, "/api/account/study-time");
      sent = options;
      return Response.json({ userId: "owner" });
    },
  );
  await postLearningInterval("owner", interval, { keepalive: true });
  assert.equal(sent?.method, "POST");
  assert.equal(sent?.keepalive, true);
  assert.deepEqual(JSON.parse(sent?.body as string), {
    ownerId: "owner",
    interval,
    generation: 0,
  });
});

test("malformed backups are rejected before any request is sent", async (t) => {
  let requested = false;
  t.mock.method(globalThis, "fetch", async () => {
    requested = true;
    return Response.json({ userId: "owner" });
  });
  await assert.rejects(
    importLearningTime(
      "owner",
      { version: 1, intervals: [{ ...interval, endedAt: "invalid" }] },
      "merge",
    ),
    /备份|记录|时间/,
  );
  assert.equal(requested, false);
});

test("exports accept valid historical imports with legacy IDs and longer intervals", async (t) => {
  const legacy = {
    ...interval,
    id: "legacy-record-1",
    endedAt: "2026-12-12T02:00:00.000Z",
  };
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      userId: "owner",
      learningTime: { version: 1, intervals: [legacy] },
    }),
  );
  assert.deepEqual(await exportLearningTime("owner"), {
    version: 1,
    intervals: [legacy],
  });
});

test("network and HTTP transport failures retain durable checkpoints for retry", async (t) => {
  let online = false;
  t.mock.method(globalThis, "fetch", async () => {
    if (!online) throw new TypeError("Failed to fetch");
    return Response.json({ error: "暂时无法同步，请重试。" }, { status: 503 });
  });
  const outbox = new StudyTimeOutbox({ indexedDB: new IDBFactory() });
  await outbox.enqueue("owner", interval);
  await assert.rejects(outbox.flush("owner", postLearningInterval), /网络/);
  online = true;
  await assert.rejects(outbox.flush("owner", postLearningInterval), /重试/);
  assert.deepEqual(await outbox.pending("owner"), [interval]);
});

test("overview requests pass their abort signal and preserve cancellation", async (t) => {
  const controller = new AbortController();
  controller.abort();
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      assert.match(url, /^\/api\/account\/study-time\?days=30&timeZone=/);
      assert.equal(options.signal, controller.signal);
      throw new DOMException("Aborted", "AbortError");
    },
  );
  await assert.rejects(loadStudyTime("owner", 30, 8, controller.signal), {
    name: "AbortError",
  });
});

test("reset deletes server history without draining an existing sender", async (t) => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", {
    value: new IDBFactory(),
    configurable: true,
  });
  const methods: string[] = [];
  let release!: (response: Response) => void, started!: () => void;
  const waiting = new Promise<void>((resolve) => {
    started = resolve;
  });
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, options: RequestInit) => {
      methods.push(String(options.method));
      if (options.method === "POST") {
        started();
        return new Promise<Response>((resolve) => {
          release = resolve;
        });
      }
      return Response.json({ userId: "reset-owner", generation: 1 });
    },
  );
  try {
    const outbox = getStudyTimeOutbox();
    await outbox.enqueue("reset-owner", interval);
    const sending = outbox.flush("reset-owner", postLearningInterval);
    await waiting;
    const resetting = clearLearningTime("reset-owner");
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(methods, ["POST", "DELETE"]);
    release(
      Response.json(
        { code: "STUDY_TIME_RESET", generation: 1 },
        { status: 409 },
      ),
    );
    await Promise.all([sending, resetting]);
    assert.deepEqual(methods, ["POST", "DELETE"]);
    assert.deepEqual(await outbox.pending("reset-owner"), []);
  } finally {
    if (prior) Object.defineProperty(globalThis, "indexedDB", prior);
    else Reflect.deleteProperty(globalThis, "indexedDB");
  }
});

test("generation survives durable retries and is part of an interval's immutable identity", async () => {
  const indexedDB = new IDBFactory();
  const outbox = new StudyTimeOutbox({ indexedDB });
  const stamped = { ...interval, generation: 7 };
  await outbox.enqueue("generation-owner", stamped);
  const reopened = new StudyTimeOutbox({ indexedDB });
  assert.deepEqual(await reopened.pending("generation-owner"), [stamped]);
  await assert.rejects(
    reopened.enqueue("generation-owner", { ...next, generation: 8 }),
  );
  const legacy = new StudyTimeOutbox({ indexedDB: new IDBFactory() });
  await legacy.enqueue("legacy-owner", interval);
  await legacy.enqueue("legacy-owner", { ...next, generation: 0 });
  assert.deepEqual(await legacy.pending("legacy-owner"), [
    { ...next, generation: 0 },
  ]);
});

test("a retired interval is acknowledged and does not block a valid generation", async (t) => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "window");
  const target = new EventTarget();
  Object.defineProperty(globalThis, "window", {
    value: target,
    configurable: true,
  });
  const resets: unknown[] = [];
  target.addEventListener("hsk-study-time-reset", (event) =>
    resets.push((event as CustomEvent).detail),
  );
  const sent: number[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, options: RequestInit) => {
      const payload = JSON.parse(String(options.body));
      sent.push(payload.generation);
      return payload.generation === 0
        ? Response.json(
            { code: "STUDY_TIME_RESET", generation: 2 },
            { status: 409 },
          )
        : Response.json({ userId: "owner" });
    },
  );
  try {
    const outbox = new StudyTimeOutbox({ indexedDB: new IDBFactory() });
    await outbox.enqueue("owner", interval);
    await outbox.enqueue("owner", {
      ...next,
      id: "22222222-2222-4222-8222-222222222222",
      generation: 2,
    });
    await outbox.flush("owner", postLearningInterval);
    assert.deepEqual(sent, [0, 2]);
    assert.deepEqual(resets, [{ ownerId: "owner", generation: 2 }]);
    assert.deepEqual(await outbox.pending("owner"), []);
  } finally {
    if (prior) Object.defineProperty(globalThis, "window", prior);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("generation bootstrap checks the owner and rejects malformed generation replies", async (t) => {
  assert.equal(typeof studyTimeClient.loadStudyTimeGeneration, "function");
  let generation: unknown = 5;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    assert.equal(url, "/api/account/study-time?generation=1");
    return Response.json({ userId: "owner", generation });
  });
  assert.equal(await studyTimeClient.loadStudyTimeGeneration("owner"), 5);
  generation = -1;
  await assert.rejects(studyTimeClient.loadStudyTimeGeneration("owner"));
  generation = "5";
  await assert.rejects(studyTimeClient.loadStudyTimeGeneration("owner"));
});

test("reset and replace discard invalid future checkpoints without posting them", async (t) => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", {
    value: new IDBFactory(),
    configurable: true,
  });
  const methods: string[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, options: RequestInit) => {
      methods.push(String(options.method));
      return Response.json({
        userId: "invalid-future-owner",
        generation: methods.length,
      });
    },
  );
  try {
    const outbox = getStudyTimeOutbox();
    const future = {
      ...interval,
      startedAt: "2099-01-01T00:00:00.000Z",
      endedAt: "2099-01-01T00:00:20.000Z",
    };
    await outbox.enqueue("invalid-future-owner", future);
    await clearLearningTime("invalid-future-owner");
    assert.deepEqual(await outbox.pending("invalid-future-owner"), []);
    await outbox.enqueue("invalid-future-owner", { ...future, generation: 1 });
    await importLearningTime(
      "invalid-future-owner",
      { version: 1, intervals: [] },
      "replace",
    );
    assert.deepEqual(methods, ["DELETE", "PUT"]);
    assert.deepEqual(await outbox.pending("invalid-future-owner"), []);
  } finally {
    if (prior) Object.defineProperty(globalThis, "indexedDB", prior);
    else Reflect.deleteProperty(globalThis, "indexedDB");
  }
});

test("retirement drops late old checkpoints while keeping new-generation records", async () => {
  const outbox = new StudyTimeOutbox({ indexedDB: new IDBFactory() });
  assert.equal(typeof outbox.retireGeneration, "function");
  await outbox.enqueue("owner", interval);
  const current = { ...next, id: "current-interval", generation: 1 };
  await outbox.enqueue("owner", current);
  await outbox.retireGeneration("owner", 1);
  await outbox.enqueue("owner", next);
  assert.deepEqual(await outbox.pending("owner"), [current]);
});
