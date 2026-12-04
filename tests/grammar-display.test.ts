import test from "node:test";
import assert from "node:assert/strict";
import { grammarDisplayText } from "../lib/grammar-display";
test("grammar sense digits disappear without changing argument or quantity numbers", () => {
  assert.equal(
    grammarDisplayText("较1、可2、同1、同2、可3、卷1、卷2、由于1"),
    "较、可、同、同、可、卷、卷、由于",
  );
  assert.equal(
    grammarDisplayText("主语+把+宾语1+动词+宾语2，3个例句，HSK5，307页"),
    "主语+把+宾语1+动词+宾语2，3个例句，HSK5，307页",
  );
});
