import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const topics = JSON.parse(
  await readFile(new URL("../data/grammar.json", import.meta.url), "utf8"),
);
const seeds = [];
for (const topic of topics) {
  let forms = topic.sourceItems.flatMap((item) =>
    ["g4-003", "g5-003"].includes(topic.id) ? item.split("、") : [item],
  );
  // 敢 is the only modal listed in the level-four grammar table; 肯 is a
  // comparison in our old teaching topic, not another listed syllabus form.
  if (topic.id === "g4-001")
    forms = forms.filter((item) => !item.startsWith("肯"));
  if (topic.id === "g4-033")
    forms = forms.flatMap((item) =>
      item === "大约/左右/前后" ? ["大约", "左右", "前后"] : item,
    );
  if (topic.id === "g5-021")
    forms = ["下来", "下去", "起来", "过来", "过去"].map(
      (ending) => `动词/形容词+${ending}`,
    );
  if (topic.id === "g5-024")
    forms = topic.sourceItems.flatMap((item) =>
      item.startsWith("前后两个动词性词语")
        ? ["连动句：因果关系", "连动句：转折关系", "连动句：条件关系"]
        : [item],
    );
  for (const form of forms) {
    const hash = createHash("sha256")
      .update(topic.id + "\0" + form)
      .digest("hex")
      .slice(0, 10);
    seeds.push({
      id: `${topic.id}-f-${hash}`,
      topicId: topic.id,
      level: topic.level,
      sourceForm: form,
      pattern: form,
      topicTitle: topic.title,
      category: topic.category,
      source: topic.source,
      topicZh: topic.zh,
      topicEn: topic.en,
      topicTh: topic.th,
    });
  }
}
await writeFile(
  new URL("../data/grammar-point-seeds.json", import.meta.url),
  JSON.stringify(seeds, null, 2) + "\n",
);
console.log(
  JSON.stringify(
    [4, 5, 6].map((level) => ({
      level,
      forms: seeds.filter((point) => point.level === level).length,
    })),
    null,
    2,
  ),
);
