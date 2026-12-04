// These links identify words literally used in syllabus sentence patterns.
// They do not claim an automatically inferred dictionary sense was reviewed.
export function linkKnowledge(vocabulary, grammar) {
  const meta = new Set([
    "动词",
    "名词",
    "形容词",
    "副词",
    "数量词",
    "量词",
    "数词",
    "主语",
    "宾语",
    "谓语",
    "定语",
    "状语",
    "补语",
    "短语",
    "句子",
    "分句",
    "词语",
    "疑问代词",
    "介词",
    "时间",
    "地点",
    "无标记紧缩复句",
  ]);
  for (const g of grammar) {
    const tokens = new Set(
      (g.pattern.match(/[\u3400-\u9fff]+/g) ?? []).filter((t) => !meta.has(t)),
    );
    g.vocabularyIds = vocabulary
      .filter((v) => v.level <= g.level && tokens.has(v.word))
      .map((v) => v.id);
    for (const v of vocabulary) {
      if (g.vocabularyIds.includes(v.id))
        v.grammarIds = [...new Set([...(v.grammarIds ?? []), g.id])];
    }
  }
}
