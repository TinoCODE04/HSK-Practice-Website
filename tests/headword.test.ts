import test from "node:test";
import assert from "node:assert/strict";
import { headword } from "../lib/headword";
test("homograph source markers are display metadata, not characters to speak", () => {
  assert.deepEqual(headword("称1"), { text: "称", marker: "1" });
  assert.deepEqual(headword("称2"), { text: "称", marker: "2" });
  assert.deepEqual(headword("过去1"), { text: "过去", marker: "1" });
  assert.deepEqual(headword("3D"), { text: "3D", marker: "" });
  assert.deepEqual(headword("承担"), { text: "承担", marker: "" });
});
