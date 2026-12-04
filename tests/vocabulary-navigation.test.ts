import test from "node:test";
import assert from "node:assert/strict";
import {
  vocabularyArrowDirection,
  vocabularyNeighbours,
} from "../lib/vocabulary-navigation";
test("continuous word navigation keeps stable IDs when mastering removes the current filtered word", () => {
  const rows = [
    { id: "v-2001", sourceNumber: 2001 },
    { id: "v-2003", sourceNumber: 2003 },
    { id: "v-2004", sourceNumber: 2004 },
  ];
  assert.deepEqual(vocabularyNeighbours(rows, "v-2002", 2002), {
    index: -1,
    previousId: "v-2001",
    nextId: "v-2003",
  });
  assert.deepEqual(vocabularyNeighbours(rows, "v-2003", 2003), {
    index: 1,
    previousId: "v-2001",
    nextId: "v-2004",
  });
  assert.deepEqual(vocabularyNeighbours([], "v-2002", 2002), {
    index: -1,
    previousId: undefined,
    nextId: undefined,
  });
});

test("reader arrow shortcuts ignore editing, IME, held keys, modifiers and handled events", () => {
  const event = {
    key: "ArrowRight",
    defaultPrevented: false,
    isComposing: false,
    keyCode: 39,
    repeat: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
  };
  assert.equal(vocabularyArrowDirection(event, false), 1);
  assert.equal(
    vocabularyArrowDirection({ ...event, key: "ArrowLeft" }, false),
    -1,
  );
  assert.equal(vocabularyArrowDirection(event, true), 0);
  for (const flag of [
    "defaultPrevented",
    "isComposing",
    "repeat",
    "altKey",
    "ctrlKey",
    "metaKey",
    "shiftKey",
  ] as const)
    assert.equal(
      vocabularyArrowDirection({ ...event, [flag]: true }, false),
      0,
      flag,
    );
  assert.equal(vocabularyArrowDirection({ ...event, keyCode: 229 }, false), 0);
  for (const key of [
    "ArrowUp",
    "ArrowDown",
    "PageUp",
    "PageDown",
    "Home",
    "End",
    "Escape",
  ])
    assert.equal(vocabularyArrowDirection({ ...event, key }, false), 0, key);
});
