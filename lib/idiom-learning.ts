import type { IdiomSummary, LocalRecord } from "./types";

export type IdiomFilter =
  "all" | "learning" | "mastered" | "favorites" | "notes";
export function filterIdioms(
  rows: IdiomSummary[],
  records: Record<string, LocalRecord>,
  category: string,
  filter: IdiomFilter,
) {
  return rows.filter((row) => {
    const record = records[row.id];
    return (
      (category === "全部" || category === row.category) &&
      (filter === "all" ||
        (filter === "favorites" && record?.favorite) ||
        (filter === "notes" && !!record?.note.trim()) ||
        (filter === "learning" &&
          (record?.mastery ?? "learning") === "learning") ||
        (filter === "mastered" && record?.mastery === "mastered"))
    );
  });
}
export function idiomNeighbors(
  rows: IdiomSummary[],
  id: string,
  order?: number,
) {
  const index = rows.findIndex((row) => row.id === id);
  return {
    index,
    previous:
      index >= 0
        ? rows[index - 1]
        : order === undefined
          ? undefined
          : rows.findLast((row) => row.order < order),
    next:
      index >= 0
        ? rows[index + 1]
        : order === undefined
          ? undefined
          : rows.find((row) => row.order > order),
  };
}
