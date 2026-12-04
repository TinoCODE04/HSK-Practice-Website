type ReaderKey = Pick<
  KeyboardEvent,
  | "key"
  | "defaultPrevented"
  | "isComposing"
  | "keyCode"
  | "repeat"
  | "altKey"
  | "ctrlKey"
  | "metaKey"
  | "shiftKey"
>;

export function vocabularyArrowDirection(
  event: ReaderKey,
  editing: boolean,
): -1 | 0 | 1 {
  if (
    editing ||
    event.defaultPrevented ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.repeat ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return 0;
  return event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
}

export function vocabularyNeighbours(
  rows: { id: string; sourceNumber: number }[],
  id: string,
  sourceNumber?: number,
) {
  const index = rows.findIndex((row) => row.id === id);
  if (index >= 0)
    return {
      index,
      previousId: rows[index - 1]?.id,
      nextId: rows[index + 1]?.id,
    };
  return {
    index,
    previousId:
      sourceNumber === undefined
        ? undefined
        : rows.findLast((row) => row.sourceNumber < sourceNumber)?.id,
    nextId:
      sourceNumber === undefined
        ? undefined
        : rows.find((row) => row.sourceNumber > sourceNumber)?.id,
  };
}
