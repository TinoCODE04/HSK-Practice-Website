import { emptyProgress, validateBackup } from "./progress-core";
import type { ProgressDocument } from "./types";
const DB_NAME = "hsk-study-room";
let connection: Promise<IDBDatabase> | undefined;
function openDB(): Promise<IDBDatabase> {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("当前浏览器不支持本地学习记录，请使用现代浏览器。"));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("documents"))
          req.result.createObjectStore("documents");
      };
      req.onsuccess = () => {
        req.result.onversionchange = () => {
          req.result.close();
          connection = undefined;
        };
        resolve(req.result);
      };
      req.onerror = () => {
        connection = undefined;
        reject(req.error ?? new Error("无法打开本地学习记录。"));
      };
      req.onblocked = () => {
        connection = undefined;
        reject(new Error("请先关闭本网站的旧标签页，再重试。"));
      };
    }).catch((error) => {
      connection = undefined;
      throw error;
    });
  return connection;
}
export async function loadProgress(): Promise<ProgressDocument> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("documents", "readonly");
    const req = tx.objectStore("documents").get("state");
    req.onsuccess = () => {
      try {
        resolve(req.result ? validateBackup(req.result) : emptyProgress());
      } catch (e) {
        reject(e);
      }
    };
    req.onerror = () => reject(req.error);
  });
}
export async function updateProgress(
  mutate: (current: ProgressDocument) => ProgressDocument,
): Promise<ProgressDocument> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("documents", "readwrite"),
      store = tx.objectStore("documents");
    let next: ProgressDocument;
    const req = store.get("state");
    req.onsuccess = () => {
      try {
        next = mutate(
          req.result ? validateBackup(req.result) : emptyProgress(),
        );
        store.put(next, "state");
      } catch (e) {
        tx.abort();
        reject(e);
      }
    };
    tx.oncomplete = () => resolve(next);
    tx.onerror = () =>
      reject(tx.error ?? new Error("本地保存失败，请重试或导出当前记录。"));
    tx.onabort = () =>
      reject(tx.error ?? new Error("本地保存已中止，原有记录没有改变。"));
  });
}
export async function closeLocalStore(): Promise<void> {
  if (connection) {
    (await connection).close();
    connection = undefined;
  }
}
