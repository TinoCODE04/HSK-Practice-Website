import test from "node:test";
import assert from "node:assert/strict";
import {
  vocabularyIndex,
  vocabularyDetail,
  grammarList,
  grammarIndex,
  grammarDetail,
  characterList,
  questionList,
  getSummary,
  globalSearch,
} from "../lib/repository";
import { getPool } from "../lib/db";
test(
  "real PostgreSQL preserves source scopes, normalized multilingual searches and question answers",
  { skip: !process.env.DATABASE_URL },
  async () => {
    try {
      assert.equal((await vocabularyIndex(4, "base")).length, 1000);
      assert.equal((await vocabularyIndex(5, "cumulative")).length, 3600);
      assert.equal((await vocabularyIndex(6, "cumulative")).length, 5400);
      const tonal = await vocabularyIndex(5, "base", "chéngdān"),
        plain = await vocabularyIndex(5, "base", "chengdan");
      assert.equal(plain[0]?.word, "承担");
      assert.equal(tonal[0]?.id, plain[0]?.id);
      assert.ok(plain[0]?.zh);
      assert.equal(
        "examples" in plain[0],
        false,
        "list summaries must not load all examples",
      );
      const traditionalSearch = await vocabularyIndex(5, "base", "驚訝");
      assert.ok(traditionalSearch.some((v) => v.word === "哎呀"));
      const aiya = await vocabularyDetail("v-2004");
      assert.ok(aiya?.zh.includes("惊讶"));
      assert.ok(!JSON.stringify(aiya?.examples).includes("讓我帶你"));
      assert.ok(
        (await vocabularyIndex(5, "base", "รับภาระ")).some(
          (w) => w.word === "承担",
        ),
      );
      assert.equal(
        (await vocabularyIndex(6, "cumulative", "' OR 1=1 --")).length,
        0,
      );
      assert.ok((await vocabularyDetail(plain[0].id))?.examples.length);
      assert.deepEqual(
        await Promise.all(
          [4, 5, 6].map(async (l) => (await grammarList(l)).length),
        ),
        [33, 28, 28],
      );
      assert.equal((await characterList(5, "cumulative", "read")).length, 1527);
      const indexes = await Promise.all([4, 5, 6].map((l) => grammarIndex(l)));
      assert.deepEqual(
        indexes.map((rows) => rows.reduce((n, g) => n + g.pointCount, 0)),
        [180, 130, 81],
      );
      assert.deepEqual(
        indexes.map((rows) => rows.reduce((n, g) => n + g.exampleCount, 0)),
        [540, 390, 244],
      );
      assert.ok(
        indexes.flat().every((g) => !("points" in g) && !("examples" in g)),
        "directory must not load lesson examples",
      );
      const lesson = await grammarDetail("g5-003");
      assert.equal(lesson?.points?.length, 16);
      assert.ok(lesson?.points?.every((p) => p.examples.length >= 3));
      assert.ok(
        (await grammarIndex(5, "ส่วนแรกปฏิเสธ")).some((g) => g.id === "g5-028"),
        "new usage explanations must be searchable in Thai",
      );
      assert.equal((await grammarIndex(5, "' OR 1=1 --")).length, 0);
      assert.equal((await characterList(6, "cumulative", "write")).length, 700);
      const summary = await getSummary();
      assert.equal(
        summary.vocabulary.reduce((n, v) => n + v.count, 0),
        5400,
      );
      assert.equal(
        summary.vocabulary.find((v) => v.level === 5)?.withExamples,
        1328,
      );
      assert.ok(
        (await globalSearch("chengdan")).vocabulary.some(
          (v) => v.word === "承担",
        ),
      );
      for (const level of [4, 5, 6]) {
        for (const q of await questionList(level)) {
          assert.ok(q.options.length >= 2);
          if (Array.isArray(q.answer))
            assert.equal(q.answer.length, q.options.length);
          else assert.ok(q.answer >= 0 && q.answer < q.options.length);
        }
      }
    } finally {
      await getPool().end();
    }
  },
);
