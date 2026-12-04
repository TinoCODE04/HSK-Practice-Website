import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import {
  loadProgress,
  updateProgress,
  closeLocalStore,
} from "../lib/local-store";
import { emptyProgress, EMPTY_RECORD } from "../lib/progress-core";
test("concurrent IndexedDB transactions retain independent edits after reopen", async () => {
  await updateProgress(() => emptyProgress());
  await Promise.all([
    updateProgress((p) => ({
      ...p,
      records: {
        ...p.records,
        x: {
          ...EMPTY_RECORD,
          note: "保存中文和ไทย",
          updatedAt: new Date().toISOString(),
        },
      },
    })),
    updateProgress((p) => ({
      ...p,
      records: {
        ...p.records,
        y: {
          ...EMPTY_RECORD,
          mastery: "mastered",
          favorite: true,
          updatedAt: new Date().toISOString(),
        },
      },
    })),
  ]);
  await closeLocalStore();
  const p = await loadProgress();
  assert.equal(p.records.x.note, "保存中文和ไทย");
  assert.equal(p.records.y.mastery, "mastered");
  assert.equal(p.records.y.favorite, true);
  await closeLocalStore();
});
test("storage initialization can be retried after a transient synchronous failure", async () => {
  await closeLocalStore();
  const original = indexedDB.open;
  indexedDB.open = () => {
    throw new DOMException("Temporary storage block", "SecurityError");
  };
  await assert.rejects(loadProgress());
  indexedDB.open = original;
  await assert.doesNotReject(loadProgress());
  await closeLocalStore();
});
test("old IndexedDB states migrate on load and are persisted without losing personal records", async () => {
  await closeLocalStore();
  const legacy = {
    ...emptyProgress(),
    records: {
      x: {
        ...EMPTY_RECORD,
        mastery: "familiar",
        favorite: true,
        confusing: true,
        note: "旧笔记",
      },
      y: { ...EMPTY_RECORD, mastery: "mastered" },
    },
  };
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("hsk-study-room", 1);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("documents", "readwrite");
    tx.objectStore("documents").put(legacy, "state");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  const loaded = await loadProgress();
  assert.equal(loaded.records.x.mastery, "learning");
  assert.equal(loaded.records.x.note, "旧笔记");
  assert.equal(loaded.records.x.favorite, true);
  assert.equal(Object.hasOwn(loaded.records.x, "confusing"), false);
  assert.equal(loaded.records.y.mastery, "mastered");
  await updateProgress((p) => ({
    ...p,
    settings: { ...p.settings, th: false },
  }));
  await closeLocalStore();
  const reopened = await loadProgress();
  assert.equal(reopened.records.x.mastery, "learning");
  assert.equal(reopened.records.y.mastery, "mastered");
  assert.equal(Object.hasOwn(reopened.records.x, "confusing"), false);
  await closeLocalStore();
});
