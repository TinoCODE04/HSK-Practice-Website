import type { Grammar, GrammarSummary } from "./types";
import { grammarDisplayText } from "./grammar-display";
// Each group is one logical cell/row in the syllabus, not a wrapped printed line.
const groups: Record<string, number[][]> = {
  "g4-001": [[0, 1]],
  "g4-002": [[0, 1, 2, 3, 4]],
  "g4-003": [
    [0, 1, 2, 3, 4],
    [5, 6, 7, 8, 9],
    [10, 11, 12],
  ],
  "g4-004": [[0, 1, 2, 3, 4, 5]],
  "g4-005": [[0, 1, 2, 3, 4, 5]],
  "g4-006": [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]],
  "g4-007": [[0, 1, 2, 3, 4]],
  "g4-008": [[0, 1, 2]],
  "g4-009": [[0], [1, 2]],
  "g4-010": [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
  "g4-011": [[0, 1, 2, 3, 4]],
  "g4-012": [[0, 1, 2, 3], [4], [5, 6], [7, 8, 9]],
  "g4-013": [
    [0, 1, 2],
    [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  ],
  "g4-014": [
    [0, 1, 2, 3],
    [4, 5],
  ],
  "g4-033": [[0], [1, 2, 3], [4, 5, 6, 7]],
  "g5-002": [[0, 1, 2]],
  "g5-003": [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], [15]],
  "g5-004": [[0, 1, 2, 3, 4, 5]],
  "g5-005": [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
  "g5-006": [
    [0, 1, 2],
    [3, 4],
  ],
  "g5-007": [
    [0, 1],
    [2, 3],
  ],
  "g5-008": [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
  "g5-009": [[0], [1, 2], [3, 4, 5], [6], [7], [8]],
  "g5-010": [[0, 1], [2, 3, 4, 5], [6]],
  "g5-021": [[0, 1, 2, 3, 4]],
  "g5-024": [[0, 1, 2], [3], [4]],
  "g6-001": [[0, 1, 2, 3, 4, 5]],
  "g6-002": [[0, 1, 2, 3]],
  "g6-004": [[0, 1, 2, 3, 4, 5], [6]],
  "g6-005": [
    [0, 1, 2],
    [3, 4, 5],
  ],
  "g6-006": [
    [0, 1, 2, 3, 4],
    [5, 6],
  ],
  "g6-007": [[0, 1, 2, 3, 4]],
  "g6-009": [[0, 1, 2, 3, 4]],
  "g6-011": [[0], [1], [2, 3], [4]],
};
const labels: Record<string, string[]> = {
  "g4-003": ["名量词·专用", "名量词·借用", "动量词"],
  "g4-004": ["程度副词"],
  "g4-005": ["范围副词"],
  "g4-006": ["时间副词"],
  "g4-007": ["频率副词"],
  "g4-008": ["方式副词"],
  "g4-009": ["关联副词", "情态副词"],
  "g4-010": ["语气副词"],
  "g4-011": ["引出时间、处所"],
  "g4-012": ["引出施事、受事", "引出原因", "引出对象", "引出凭借、依据"],
  "g4-013": ["连接词或词组", "连接分句或句子"],
  "g4-014": ["其他助词", "叹词"],
  "g5-002": ["指示代词"],
  "g5-003": ["名量词", "动量词"],
  "g5-004": ["程度副词"],
  "g5-005": ["时间副词"],
  "g5-006": ["频率副词", "方式副词"],
  "g5-007": ["关联副词", "情态副词"],
  "g5-008": ["语气副词"],
  "g5-009": [
    "引出时间、处所",
    "引出方向、路径",
    "引出对象",
    "引出凭借、依据",
    "引出凭借、依据",
    "引出凭借、依据",
  ],
  "g5-010": ["连接词或词组", "连接分句或句子", "其他助词"],
  "g6-001": ["类前缀"],
  "g6-002": ["类后缀"],
  "g6-004": ["名量词", "动量词"],
  "g6-005": ["程度副词", "范围副词"],
  "g6-006": ["时间副词", "频率副词"],
  "g6-007": ["方式副词"],
  "g6-009": ["语气副词"],
  "g6-011": ["连词", "结构助词", "语气助词", "其他助词"],
};
export function syllabusRows(topic: Grammar): Grammar[] {
  const points = topic.points ?? [];
  const sets = groups[topic.id] ?? points.map((_, i) => [i]);
  return sets.map((indices, index) => {
    const members = indices.map((i) => points[i]);
    if (members.some((p) => !p))
      throw Error(`Incomplete syllabus row ${topic.id}`);
    let title = members.map((p) => p.sourceForm).join("、");
    if (topic.id === "g4-001") title = "敢";
    if (topic.id === "g5-021")
      title =
        "趋向补语的引申用法：表示状态意义：动词/形容词+下来/下去/起来/过来/过去";
    if (topic.id === "g5-024" && index === 0)
      title = "前后两个动词性词语具有因果、转折、条件关系";
    if (topic.id === "g4-033" && index === 1)
      title = "用“大约、左右、前后”表示概数";
    if (topic.id === "g4-033" && index === 2)
      title = "小数、分数、百分数、倍数的表示法";
    return {
      ...topic,
      id:
        index === 0
          ? topic.id
          : `${topic.id}-r-${members[0].id.split("-f-")[1]}`,
      originalTopicId: topic.id,
      title,
      category: labels[topic.id]?.[index]
        ? `${topic.category.split("·")[0]}·${labels[topic.id][index]}`
        : topic.category,
      points: members,
    };
  });
}
export function rowSummary(row: Grammar): GrammarSummary {
  return {
    id: row.id,
    level: row.level,
    title: grammarDisplayText(row.title),
    category: row.category,
    pattern: grammarDisplayText(row.title),
    source: row.source,
    pointCount: row.points?.length ?? 0,
    exampleCount: row.points?.reduce((n, p) => n + p.examples.length, 0) ?? 0,
    pointTitles: row.points?.map((p) => grammarDisplayText(p.title)) ?? [],
  };
}
export function orderedSyllabusRows(topics: Grammar[]): Grammar[] {
  const rows = topics.flatMap(syllabusRows);
  const orders: Record<number, string[]> = {
    4: [
      "一+量词+比+一+量词",
      "在……方面",
      "够……的",
      "拿……来说",
      "再也不/没……",
      "怎么都/也+不/没……",
      "为了……而……",
      "动词+一X是一X",
      "（没）有什么（好）X的",
      "X是X，Y是Y",
      "X也得X，不X也得X",
      "X就是了",
      "还X呢",
      "你X你的吧",
      "让/叫你X你就X",
      "说什么/怎么（着）也得X",
      "X就X（点儿）吧",
      "X是X",
    ],
    5: [
      "从……来看",
      "A的A，B的B",
      "（自）……以来",
      "由……组成",
      "X也不是，Y也不是",
      "X也X不得，Y也Y不得",
      "X是它，Y也是它",
      "X着也是X着",
      "不管怎样说",
      "真有你/他/她的",
      "X什么X",
      "什么X不X（的）",
      "不X白不X",
      "X来X去，都是/就是……",
      "动词+什么（就）是什么",
    ],
  };
  for (const level of [4, 5]) {
    const indexes = rows.flatMap((r, i) =>
      r.level === level && r.category === "固定格式" ? [i] : [],
    );
    const sorted = indexes
      .map((i) => rows[i])
      .sort(
        (a, b) =>
          orders[level].indexOf(a.title) - orders[level].indexOf(b.title),
      );
    indexes.forEach((i, j) => (rows[i] = sorted[j]));
  }
  return rows;
}
