import test from "node:test";
import assert from "node:assert/strict";
import {
  formatChineseDefinition,
  normalizeChineseTypography,
} from "../lib/vocabulary-copy";

test("dictionary senses and example separators become readable without losing 暗 usages", () => {
  const original =
    "光线不足；黑暗（跟“明”相对）。例：太阳落山了，天色渐渐~下来。；隐藏不露的；秘密的。例：~号｜明人不做~事。；糊涂；不明白。例：~昧｜兼听则明，偏信则~。；（颜色）浓重，不鲜明。例：~紫｜~绿。";
  const senses = formatChineseDefinition(original, "暗");
  assert.equal(senses.length, 4);
  assert.equal(senses[0].meaning, "光线不足；黑暗（跟“明”相对）。");
  assert.deepEqual(
    senses.map((sense) => sense.examples),
    [
      ["太阳落山了，天色渐渐暗下来。"],
      ["暗号", "明人不做暗事。"],
      ["暗昧", "兼听则明，偏信则暗。"],
      ["暗紫", "暗绿。"],
    ],
  );
  assert.doesNotMatch(JSON.stringify(senses), /[~～|｜]/u);
  assert.ok(original.includes("~号｜"));
});

test("dictionary placeholders use the clean headword, retain reduplication and preserve numeric ranges", () => {
  const [sense] = formatChineseDefinition(
    "使心情安适。例：~病人 | 你要多~~他，叫他别太难过。",
    "安慰",
  );
  assert.deepEqual(sense.examples, [
    "安慰病人",
    "你要多安慰安慰他，叫他别太难过。",
  ]);
  assert.equal(
    formatChineseDefinition("例：一~书。", "本2")[0].examples[0],
    "一本书。",
  );
  assert.equal(
    formatChineseDefinition("例：练习3~5次、３ ～ ５次。", "次")[0].examples[0],
    "练习3~5次、３ ～ ５次。",
  );
});

test("Chinese quotes are standardized without deleting dialogue or changing translations", () => {
  assert.equal(
    normalizeChineseTypography(
      "「唉，算了吧，」狄马心想：「这实在不是挑三挑四的时候。」",
    ),
    "“唉，算了吧，”狄马心想：“这实在不是挑三挑四的时候。”",
  );
  assert.equal(
    normalizeChineseTypography("「请读『春』这一篇。」"),
    "“请读‘春’这一篇。”",
  );
  assert.equal(
    normalizeChineseTypography("3~5; English and ไทย"),
    "3~5; English and ไทย",
  );
});

test("separator cleanup distinguishes examples from synonym labels and handles missing definitions", () => {
  assert.deepEqual(
    formatChineseDefinition(
      "胎儿从母体中分离出来：例：出生率。|他出生在一个偏僻的山村。",
      "出生",
    ),
    [
      {
        meaning: "胎儿从母体中分离出来",
        examples: ["出生率。", "他出生在一个偏僻的山村。"],
      },
    ],
  );
  assert.equal(
    formatChineseDefinition(
      "冰变成水。［近义词］融解|消融。［反义词］凝结|凝固。",
      "融化",
    )[0].meaning,
    "冰变成水。近义词：融解、消融。反义词：凝结、凝固。",
  );
  assert.deepEqual(formatChineseDefinition("", "词"), []);
  assert.equal(formatChineseDefinition("甲｜乙", "词")[0].meaning, "甲；乙");
  assert.deepEqual(formatChineseDefinition("如:", "如"), [
    { meaning: "如:", examples: [] },
  ]);
});
