import test from "node:test";
import assert from "node:assert/strict";
import { createVocabularyCache } from "../lib/vocabulary-cache";
import type { Vocabulary } from "../lib/types";

const word = (id: string) => ({ id, word: id }) as Vocabulary;

test("adjacent-word preloads share an in-flight request and serve navigation from memory", async () => {
  let reads = 0,
    finish!: (value: Vocabulary) => void;
  const cache = createVocabularyCache(() => {
    reads++;
    return new Promise<Vocabulary>((resolve) => {
      finish = resolve;
    });
  });
  const preload = cache.load("v-2002"),
    navigation = cache.load("v-2002");
  assert.equal(preload, navigation);
  assert.equal(cache.peek("v-2002"), undefined);
  finish(word("v-2002"));
  await preload;
  assert.equal((await cache.load("v-2002")).id, "v-2002");
  assert.equal(cache.peek("v-2002")?.id, "v-2002");
  assert.equal(reads, 1);
});

test("failed or mismatched detail responses are not cached and can be retried", async () => {
  let reads = 0;
  const cache = createVocabularyCache(async (id) => {
    if (++reads === 1) throw new Error("offline");
    if (reads === 2) return word("wrong-word");
    return word(id);
  });
  await assert.rejects(cache.load("v-2001"), /offline/);
  await assert.rejects(cache.load("v-2001"), /词条/);
  assert.equal(cache.peek("v-2001"), undefined);
  assert.equal((await cache.load("v-2001")).id, "v-2001");
  assert.equal(reads, 3);
});

test("detail cache expires and evicts least recently used words instead of loading the entire corpus", async () => {
  let now = 0,
    reads = 0;
  const cache = createVocabularyCache(
    async (id) => {
      reads++;
      return word(id);
    },
    { maxEntries: 2, ttl: 100, now: () => now },
  );
  await cache.load("a");
  await cache.load("b");
  await cache.load("a");
  await cache.load("c");
  assert.equal(cache.peek("b"), undefined);
  assert.equal(cache.peek("a")?.id, "a");
  now = 101;
  assert.equal(cache.peek("a"), undefined);
  await cache.load("a");
  assert.equal(reads, 4);
});
