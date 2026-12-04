import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadExamContent } from "../scripts/exam-data.mjs";

test("HSK4–6 guide covers every official part with correct totals, timings and real practice targets", async () => {
  const exams = await loadExamContent();
  const questions = JSON.parse(
    await readFile(new URL("../data/questions.json", import.meta.url), "utf8"),
  );
  const expected = {
    4: [70, 85, 75, 7],
    5: [72, 110, 100, 7],
    6: [82, 125, 115, 8],
  };
  const ids = new Set();
  for (const exam of exams) {
    const [count, minutes, working, parts] = expected[exam.level as 4 | 5 | 6];
    assert.equal(exam.totalQuestions, count);
    assert.equal(exam.totalMinutes, minutes);
    assert.equal(
      exam.sections.reduce((n, s) => n + s.minutes, 0),
      working,
    );
    assert.equal(exam.sections.flatMap((s) => s.parts).length, parts);
    for (const section of exam.sections) {
      assert.equal(
        section.parts.reduce((n, p) => n + p.count, 0),
        section.count,
      );
      for (const part of section.parts) {
        const guide = part.guide!;
        assert.ok(guide?.id && !ids.has(guide.id));
        ids.add(guide.id);
        assert.ok(guide.range && guide.focus.length > 10);
        assert.ok(guide.steps.length >= 2 && guide.pitfalls.length >= 1);
        const limits =
          exam.level === 4 ? [22, 27] : exam.level === 5 ? [29, 35] : [37, 44];
        assert.ok(
          guide.sourcePage >= limits[0] && guide.sourcePage <= limits[1],
        );
        if (guide.writingTaskId) {
          assert.equal(section.name, "写作");
          assert.ok(
            exam.writingTasks.some((t) => t.id === guide.writingTaskId),
          );
        } else {
          assert.ok(
            guide.sample?.prompt &&
              guide.sample.answer &&
              guide.sample.explanation,
          );
          assert.ok(guide.sample.text || guide.sample.options?.length);
        }
        for (const id of guide.practiceIds ?? [])
          assert.ok(
            questions.some(
              (q: { id: string; level: number }) =>
                q.id === id && q.level === exam.level,
            ),
            id,
          );
      }
    }
  }
  assert.equal(ids.size, 22);
});

test("guide keeps PDF timing notes, image writing requirements and adapted question labels distinct", async () => {
  const exams = await loadExamContent();
  const five = exams.find((e) => e.level === 5)!;
  assert.equal(five.writingTasks[0].minChars, 100);
  assert.equal(five.writingTasks[1].minChars, 200);
  assert.ok(five.writingTasks[0].image);
  const order = five.sections[1].parts[1].guide!;
  assert.equal(order.sample?.answer, "B → A → E → D → C");
  assert.equal(order.sample?.options?.length, 5);
  const questions = JSON.parse(
    await readFile(new URL("../data/questions.json", import.meta.url), "utf8"),
  );
  for (const id of ["q4-016", "q4-017", "q6-015"])
    assert.equal(
      questions.find((q: { id: string }) => q.id === id).sourceKind,
      "adapted-sample",
    );
});
