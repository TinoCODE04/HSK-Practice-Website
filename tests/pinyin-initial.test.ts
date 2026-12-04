import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pinyinInitial } from "../lib/pinyin";

test("pinyin letter groups ignore tones, case and leading spacing", () => {
  for (const [pinyin, letter] of [
    ["āi", "A"],
    [" àihù", "A"],
    ["chéngdān", "C"],
    ["Zhōngguó", "Z"],
    ["nǚ", "N"],
    ["lǜ", "L"],
    ["ǚ", "U"],
    ["", ""],
    ["  ", ""],
  ])
    assert.equal(pinyinInitial(pinyin), letter);
});

test("letter groups cover the complete catalog without losing source IDs", () => {
  const words = JSON.parse(
    readFileSync(new URL("../data/vocabulary.json", import.meta.url), "utf8"),
  ) as { id: string; word: string; pinyin: string; level: number }[];
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const grouped = letters.flatMap((letter) =>
    words.filter((word) => pinyinInitial(word.pinyin) === letter),
  );
  assert.equal(grouped.length, 5400);
  assert.deepEqual(
    grouped.map((w) => w.id).sort(),
    words.map((w) => w.id).sort(),
  );
  const a5 = words.filter(
    (word) => word.level === 5 && pinyinInitial(word.pinyin) === "A",
  );
  assert.deepEqual(
    a5.slice(0, 4).map((w) => w.word),
    ["唉", "哎", "爱护", "哎呀"],
  );
  assert.ok(
    words
      .filter((word) => word.level === 5 && pinyinInitial(word.pinyin) === "C")
      .some((word) => word.word === "承担"),
  );
});
