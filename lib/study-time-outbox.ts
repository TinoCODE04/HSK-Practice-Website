import type { LearningInterval } from "./study-time-types";
export type IntervalSender = (
  ownerId: string,
  interval: LearningInterval,
) => Promise<void>;
type Row = { ownerId: string; id: string; interval: LearningInterval };
const STORE = "intervals";
const key = (owner: string, id: string) => JSON.stringify([owner, id]);
function sameInterval(a: LearningInterval, b: LearningInterval) {
  return (
    a.id === b.id &&
    a.startedAt === b.startedAt &&
    a.module === b.module &&
    a.level === b.level &&
    (a.generation ?? 0) === (b.generation ?? 0)
  );
}
function longest(a: LearningInterval | undefined, b: LearningInterval) {
  if (a && !sameInterval(a, b))
    throw new Error("学习时间记录冲突，请重试同步。");
  return a && a.endedAt >= b.endedAt ? a : b;
}

/** Durable, account-partitioned queue; acknowledgements compare the exact sent endpoint. */
export class StudyTimeOutbox {
  private readonly factory: () => IDBFactory;
  private database: Promise<IDBDatabase> | undefined;
  private memory = new Map<string, Row>();
  private flights = new Map<string, Promise<void>>();
  private generations = new Map<string, number>();
  constructor(options: { indexedDB?: IDBFactory | (() => IDBFactory) } = {}) {
    const provided = options.indexedDB;
    this.factory =
      typeof provided === "function"
        ? provided
        : () => provided ?? globalThis.indexedDB;
  }
  private db(): Promise<IDBDatabase> {
    if (!this.database) {
      this.database = new Promise<IDBDatabase>((resolve, reject) => {
        const factory = this.factory();
        if (!factory)
          throw new Error("浏览器无法保存学习时间，请允许本地存储后重试。");
        const request = factory.open("hsk-study-time-outbox", 1);
        request.onupgradeneeded = () => {
          const store = request.result.createObjectStore(STORE, {
            keyPath: ["ownerId", "id"],
          });
          store.createIndex("ownerId", "ownerId", { unique: false });
        };
        request.onsuccess = () => {
          const database = request.result;
          database.onversionchange = () => {
            database.close();
            this.database = undefined;
          };
          resolve(database);
        };
        request.onerror = () =>
          reject(request.error ?? new Error("无法保存学习时间，请重试。"));
        request.onblocked = () =>
          reject(
            new Error("学习时间本地存储被其他页面占用，请关闭旧页面后重试。"),
          );
      }).catch((error) => {
        this.database = undefined;
        throw error;
      });
    }
    return this.database;
  }
  private async transaction<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore, result: (value: T) => void) => void,
  ): Promise<T> {
    const database = await this.db();
    return new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      let value: T;
      transaction.oncomplete = () => resolve(value);
      transaction.onerror = () =>
        reject(
          transaction.error ?? new Error("学习时间本地保存失败，请重试。"),
        );
      transaction.onabort = () =>
        reject(
          transaction.error ?? new Error("学习时间本地保存中断，请重试。"),
        );
      try {
        action(transaction.objectStore(STORE), (result) => {
          value = result;
        });
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    });
  }
  private persist(row: Row): Promise<void> {
    if (this.isRetired(row.ownerId, row.interval)) return Promise.resolve();
    return this.transaction<void>("readwrite", (store) => {
      const request = store.get([row.ownerId, row.id]);
      request.onsuccess = () => {
        if (this.isRetired(row.ownerId, row.interval)) return;
        const previous = request.result as Row | undefined;
        // An interval's immutable identity is checked before enqueue; persisted
        // collisions are kept rather than silently relabeling study history.
        if (previous && !sameInterval(previous.interval, row.interval)) {
          store.transaction.abort();
          return;
        }
        store.put({
          ...row,
          interval: longest(previous?.interval, row.interval),
        });
      };
    });
  }
  async enqueue(owner: string, interval: LearningInterval): Promise<void> {
    if (!owner) throw new Error("请先登录后保存学习时间。");
    if (this.isRetired(owner, interval)) return;
    const id = key(owner, interval.id);
    const row = {
      ownerId: owner,
      id: interval.id,
      interval: { ...longest(this.memory.get(id)?.interval, interval) },
    };
    // Retain the checkpoint in memory even when durable storage rejects it.
    this.memory.set(id, row);
    await this.persist(row);
  }
  async pending(owner: string): Promise<LearningInterval[]> {
    const rows = await this.transaction<Row[]>("readonly", (store, result) => {
      const request = store.index("ownerId").getAll(owner);
      request.onsuccess = () => result(request.result as Row[]);
    });
    const intervals = new Map(rows.map((row) => [row.id, row.interval]));
    for (const row of this.memory.values())
      if (row.ownerId === owner)
        intervals.set(row.id, longest(intervals.get(row.id), row.interval));
    return [...intervals.values()]
      .filter((interval) => !this.isRetired(owner, interval))
      .map((interval) => ({ ...interval }));
  }
  private async acknowledge(owner: string, interval: LearningInterval) {
    await this.transaction<void>("readwrite", (store) => {
      const request = store.get([owner, interval.id]);
      request.onsuccess = () => {
        const row = request.result as Row | undefined;
        if (
          row &&
          sameInterval(row.interval, interval) &&
          row.interval.endedAt === interval.endedAt
        )
          store.delete([owner, interval.id]);
      };
    });
    const id = key(owner, interval.id),
      current = this.memory.get(id);
    if (
      current &&
      sameInterval(current.interval, interval) &&
      current.interval.endedAt === interval.endedAt
    )
      this.memory.delete(id);
  }
  flush(owner: string, send: IntervalSender): Promise<void> {
    const current = this.flights.get(owner);
    if (current) return current;
    const flight = this.flushOwner(owner, send).finally(() => {
      this.flights.delete(owner);
    });
    this.flights.set(owner, flight);
    return flight;
  }
  private async flushOwner(owner: string, send: IntervalSender) {
    for (;;) {
      for (const row of this.memory.values())
        if (row.ownerId === owner) await this.persist(row);
      const intervals = await this.pending(owner);
      if (!intervals.length) return;
      for (const interval of intervals) {
        if (!this.isRetired(owner, interval)) {
          try {
            await send(owner, interval);
          } catch (error) {
            // A deliberate reset may retire a sender while it is in flight.
            if (!this.isRetired(owner, interval)) throw error;
          }
        }
        await this.acknowledge(owner, interval);
      }
    }
  }
  private isRetired(owner: string, interval: LearningInterval) {
    return (interval.generation ?? 0) < (this.generations.get(owner) ?? 0);
  }
  /** Retire only old history, preserving records that start after the reset. */
  async retireGeneration(owner: string, generation: number): Promise<void> {
    if (!Number.isSafeInteger(generation) || generation < 0)
      throw new Error("学习时间版本不正确，请重试。");
    this.generations.set(
      owner,
      Math.max(generation, this.generations.get(owner) ?? 0),
    );
    for (const [id, row] of this.memory)
      if (row.ownerId === owner && this.isRetired(owner, row.interval))
        this.memory.delete(id);
    await this.transaction<void>("readwrite", (store) => {
      const request = store.index("ownerId").openCursor(owner);
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          if (this.isRetired(owner, (cursor.value as Row).interval))
            cursor.delete();
          cursor.continue();
        }
      };
    });
  }
  async clear(owner: string): Promise<void> {
    await this.flights.get(owner)?.catch(() => {});
    await this.transaction<void>("readwrite", (store) => {
      const request = store.index("ownerId").openKeyCursor(owner);
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          store.delete(cursor.primaryKey);
          cursor.continue();
        }
      };
    });
    for (const [id, row] of this.memory)
      if (row.ownerId === owner) this.memory.delete(id);
  }
}

let sharedOutbox: StudyTimeOutbox | undefined;
export function getStudyTimeOutbox() {
  return (sharedOutbox ??= new StudyTimeOutbox());
}
