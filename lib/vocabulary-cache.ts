import type { Vocabulary } from "./types";

/** Small, session-local public-content cache. Personal records never enter it. */
export function createVocabularyCache(
  read: (id: string) => Promise<Vocabulary>,
  { maxEntries = 48, ttl = 5 * 60_000, now = Date.now } = {},
) {
  const entries = new Map<string, { value: Vocabulary; expires: number }>();
  const pending = new Map<string, Promise<Vocabulary>>();
  function peek(id: string) {
    const entry = entries.get(id);
    return entry && entry.expires > now() ? entry.value : undefined;
  }
  function load(id: string): Promise<Vocabulary> {
    const cached = peek(id);
    if (cached) {
      const entry = entries.get(id)!;
      entries.delete(id);
      entries.set(id, entry);
      return Promise.resolve(cached);
    }
    const running = pending.get(id);
    if (running) return running;
    const request = read(id).then((value) => {
      if (!value || value.id !== id)
        throw new Error("没有找到这个词条，请重新选择。");
      entries.delete(id);
      entries.set(id, { value, expires: now() + ttl });
      while (entries.size > maxEntries)
        entries.delete(entries.keys().next().value!);
      return value;
    });
    pending.set(id, request);
    // Handle both branches without creating an unobserved rejected finally promise.
    void request.then(
      () => pending.delete(id),
      () => pending.delete(id),
    );
    return request;
  }
  return { peek, load };
}
