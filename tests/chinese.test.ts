import test from "node:test";
import assert from "node:assert/strict";
import { toSimplified, simplifyLearningContent } from "../lib/chinese";
import { readFileSync } from "node:fs";
test("mixed Chinese preserves legitimate 著 and 么 forms across repeated imports", () => {
  const source =
    "顯著、著稱、著作、著名、看著、著急、背負；為不麼不喝杯茶甚麼的呢？";
  const expected =
    "显著、著称、著作、著名、看着、着急、背负；为不么不喝杯茶甚么的呢？";
  assert.equal(toSimplified(source), expected);
  assert.equal(toSimplified(expected), expected);
  const sourceRows = JSON.parse(
    readFileSync(new URL("../data/enrichment.json", import.meta.url), "utf8"),
  );
  for (const [id, row] of Object.entries(sourceRows)) {
    const first = simplifyLearningContent(row);
    assert.deepEqual(
      simplifyLearningContent(first),
      first,
      `repeat conversion ${id}`,
    );
  }
});
test("traditional definitions and contextual examples become simplified Chinese", () => {
  assert.equal(
    toSimplified("表示驚訝、驚恐、著急、讚嘆；這個詞讓人覺得有點累。"),
    "表示惊讶、惊恐、着急、赞叹；这个词让人觉得有点累。",
  );
  const item = {
    id: "v-2004",
    word: "哎呀",
    pinyin: "āiyā",
    zh: "表示驚訝。",
    en: "oh my",
    th: "โอ้โห",
    collocations: ["學習漢語"],
    examples: [
      {
        zh: "讓我帶你去睡覺。",
        en: "Let me take you to bed.",
        th: "ให้ฉันพาคุณไปนอน",
      },
    ],
    source: { title: "原始詞彙.pdf", url: "https://example.test/詞彙" },
  };
  const simplified = simplifyLearningContent(item);
  assert.equal(simplified.zh, "表示惊讶。");
  assert.equal(simplified.examples[0].zh, "让我带你去睡觉。");
  assert.deepEqual(simplified.collocations, ["学习汉语"]);
  assert.equal(simplified.id, item.id);
  assert.equal(simplified.word, item.word);
  assert.equal(simplified.pinyin, item.pinyin);
  assert.equal(simplified.en, item.en);
  assert.equal(simplified.th, item.th);
  assert.deepEqual(simplified.source, item.source);
  assert.equal(item.zh, "表示驚訝。");
});
test("conversion covers grammar/exam prose and merges only duplicate simplified examples", () => {
  const g = {
    id: "g5-001",
    title: "詞語運用",
    pattern: "從……來看",
    zh: "這是語法說明",
    sourceItems: ["語句一"],
    commonErrors: [
      { wrong: "錯誤句", correct: "正確句", explanation: "語序問題" },
    ],
    examples: [
      { zh: "我們一起學習。", en: "We study together.", th: "เรียนด้วยกัน" },
      { zh: "我们一起学习。", en: "We study together.", th: "เรียนด้วยกัน" },
      {
        zh: "他在圖書館看書。",
        en: "He reads in the library.",
        th: "เขาอ่านหนังสือที่ห้องสมุด",
      },
    ],
  };
  const result = simplifyLearningContent(g);
  assert.equal(result.title, "词语运用");
  assert.equal(result.commonErrors[0].explanation, "语序问题");
  assert.equal(result.examples.length, 2);
  assert.equal(result.examples[1].zh, "他在图书馆看书。");
  assert.deepEqual(simplifyLearningContent(result), result);
  assert.deepEqual(
    simplifyLearningContent({
      title: "寫作",
      writingTasks: [
        {
          prompt: "請看圖寫話。",
          outline: ["說明經過"],
          checklist: ["檢查標點"],
          image: "/images/原圖.png",
        },
      ],
    }),
    {
      title: "写作",
      writingTasks: [
        {
          prompt: "请看图写话。",
          outline: ["说明经过"],
          checklist: ["检查标点"],
          image: "/images/原圖.png",
        },
      ],
    },
  );
});
