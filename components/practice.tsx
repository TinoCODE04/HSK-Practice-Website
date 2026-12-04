"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { FilterSelect } from "./filter-select";
import { useCatalog } from "@/hooks/use-catalog";
import { useStudy } from "./study-provider";
import { shuffled } from "@/lib/progress-core";
import {
  answerText,
  isCorrectAnswer,
  QUESTION_LABELS,
} from "@/lib/study-logic";
import type { Question } from "@/lib/types";
import {
  DataError,
  EmptyBlock,
  LoadingBlock,
  NoteEditor,
  PageHeading,
} from "./study-parts";

export function PracticePage() {
  const { document, ready, addAttempt } = useStudy(),
    level = document.settings.level,
    params = useSearchParams();
  const requestedIds = params.get("ids") ?? "",
    knowledge = params.get("knowledge"),
    section = params.get("section");
  const bank = useCatalog<Question[]>({
    type: "questions",
    level,
    ...(requestedIds ? { ids: requestedIds } : {}),
  });
  const [type, setType] = useState("all"),
    [count, setCount] = useState(10),
    [timed, setTimed] = useState(false),
    [seconds, setSeconds] = useState(0),
    [running, setRunning] = useState(false),
    [group, setGroup] = useState<Question[]>([]),
    [index, setIndex] = useState(0),
    [answer, setAnswer] = useState<number | number[]>(-1),
    [submitted, setSubmitted] = useState(false),
    [correct, setCorrect] = useState(false),
    [score, setScore] = useState(0),
    [finished, setFinished] = useState(false),
    [saving, setSaving] = useState(false);
  const available = useMemo(
    () =>
      (bank.data ?? []).filter(
        (q) =>
          (type === "all" || q.type === type) &&
          (!knowledge || q.relatedIds?.includes(knowledge)) &&
          (!section ||
            (section === "reading"
              ? ["reading", "ordering"].includes(q.type)
              : section === "transcript"
                ? q.type === "transcript"
                : true)),
      ),
    [bank.data, type, knowledge, section],
  );
  useEffect(() => {
    setGroup([]);
    setFinished(false);
    setRunning(false);
  }, [level, knowledge, requestedIds, section]);
  useEffect(() => {
    if (!running || !timed || finished) return;
    const t = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [running, timed, finished]);
  const q = group[index],
    types = Array.from(new Set(bank.data?.map((q) => q.type) ?? []));
  function start() {
    setGroup(shuffled(available).slice(0, count));
    setIndex(0);
    setAnswer(-1);
    setSubmitted(false);
    setCorrect(false);
    setScore(0);
    setSeconds(0);
    setRunning(true);
    setFinished(false);
  }
  async function submit() {
    if (!q || saving) return;
    const ok = isCorrectAnswer(answer, q.answer);
    setSaving(true);
    const saved = await addAttempt({
      id: crypto.randomUUID(),
      questionId: q.id,
      level: q.level,
      type: q.type,
      answer,
      correct: ok,
      at: new Date().toISOString(),
    });
    setSaving(false);
    if (saved) {
      setCorrect(ok);
      setSubmitted(true);
      if (ok) setScore((n) => n + 1);
    }
  }
  function next() {
    if (index === group.length - 1) {
      setFinished(true);
      setRunning(false);
      return;
    }
    setIndex((i) => i + 1);
    setAnswer(-1);
    setSubmitted(false);
    setCorrect(false);
  }
  return (
    <>
      <PageHeading
        title="分项练习"
        description={`HSK${level} · 作答后查看解析，错误记录保存在此浏览器`}
      />
      {params.get("section") === "transcript" && (
        <p className="content-gap">
          当前没有可播放的官方听力音频，以下为文字练习。整套听力模拟暂不启用。
        </p>
      )}
      {bank.error ? (
        <DataError message={bank.error} retry={bank.retry} />
      ) : bank.loading || !ready ? (
        <LoadingBlock />
      ) : finished ? (
        <>
          <EmptyBlock
            title={`本组完成：${score} / ${group.length}`}
            description={`${timed ? `用时 ${Math.floor(seconds / 60)}分${seconds % 60}秒。` : ""}每次作答均已保留；重新答对也不会删除错题历史。`}
          />
          <div className="row center">
            <Button
              onClick={() => {
                setGroup([]);
                setFinished(false);
              }}
            >
              重新选择练习
            </Button>
            <Button variant="outline" asChild>
              <Link href="/collections?tab=mistakes">查看错题本</Link>
            </Button>
          </div>
        </>
      ) : !q ? (
        <>
          <div className="form-row">
            <div className="form-item">
              <label>练习题型</label>
              <FilterSelect
                label="练习题型"
                value={type}
                onChange={setType}
                options={[
                  { value: "all", label: "全部题型" },
                  ...types.map((t) => ({
                    value: t,
                    label: QUESTION_LABELS[t] ?? t,
                  })),
                ]}
              />
            </div>
            <div className="form-item">
              <label htmlFor="question-count">题量</label>
              <Input
                id="question-count"
                type="number"
                min={1}
                max={100}
                value={count}
                onChange={(e) =>
                  setCount(
                    Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                  )
                }
              />
            </div>
            <label className="check-label">
              <input
                type="checkbox"
                checked={timed}
                onChange={(e) => setTimed(e.target.checked)}
              />
              记录练习用时
            </label>
          </div>
          <p className="result-summary">
            当前筛选 {available.length} 道题 · 官方样题与原创练习分别标注
            {knowledge ? " · 已关联当前语法" : ""}
          </p>
          {available.length ? (
            <Button onClick={start}>开始练习</Button>
          ) : (
            <EmptyBlock
              title="当前知识点还没有对应题目"
              description="可清除筛选，练习本级其他题目。"
            />
          )}
          <p className="muted small section-rule">
            这是分项学习题库。题量与音频尚未达到整套模拟标准，当前不提供模拟考试成绩。
          </p>
        </>
      ) : (
        <section className="quiz-panel">
          <div className="row between">
            <span>
              第 {index + 1} / {group.length} 题 ·{" "}
              {QUESTION_LABELS[q.type] ?? q.type}
            </span>
            <Badge variant="outline">
              {q.sourceKind === "official-sample"
                ? "官方样题"
                : q.sourceKind === "adapted-sample"
                  ? "官方材料改编"
                  : "原创练习"}
            </Badge>
            {timed && (
              <span className="timer-display">
                {Math.floor(seconds / 60)}:
                {String(seconds % 60).padStart(2, "0")}
              </span>
            )}
          </div>
          {q.passage && <div className="passage">{q.passage}</div>}
          {q.image && (
            <img src={q.image} alt="题目配图" className="question-image" />
          )}
          <h2 className="quiz-prompt">{q.prompt}</h2>
          {Array.isArray(q.answer) && (
            <>
              <p className="small muted">
                按正确顺序依次点击段落；点击“清除顺序”可以重排。
              </p>
              <div className="ordering-line">
                {(Array.isArray(answer) ? answer : []).map((n, i) => (
                  <span className="ordering-slot" key={i}>
                    {String.fromCharCode(65 + n)}
                  </span>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={submitted}
                  onClick={() => setAnswer([])}
                >
                  清除顺序
                </Button>
              </div>
            </>
          )}
          <div className="quiz-options">
            {q.options.map((option, i) => {
              const selected = Array.isArray(answer)
                ? answer.includes(i)
                : answer === i;
              const showCorrect =
                submitted && !Array.isArray(q.answer) && q.answer === i;
              return (
                <button
                  className={`quiz-option ${selected ? "selected" : ""} ${showCorrect ? "correct" : ""} ${submitted && selected && !correct ? "incorrect" : ""}`}
                  key={i}
                  disabled={submitted}
                  aria-pressed={selected}
                  onClick={() =>
                    setAnswer(
                      Array.isArray(q.answer)
                        ? [...(Array.isArray(answer) ? answer : []), i].filter(
                            (n, j, a) => a.indexOf(n) === j,
                          )
                        : i,
                    )
                  }
                >
                  <span className="option-letter">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span>{option}</span>
                </button>
              );
            })}
          </div>
          {submitted ? (
            <>
              <div className="answer-explanation" role="status">
                <strong>{correct ? "回答正确" : "这道题需要再看看"}</strong>
                <p className="mt-2">
                  参考答案：{answerText(q.options, q.answer)}
                </p>
                <p className="prose">{q.explanation}</p>
                <div className="row flex-wrap">
                  {q.relatedIds?.map((id) => (
                    <Link
                      className="text-link"
                      key={id}
                      href={
                        id.startsWith("v-")
                          ? `/vocabulary?id=${id}`
                          : `/grammar?id=${id}`
                      }
                    >
                      返回相关{id.startsWith("v-") ? "词汇" : "语法"}
                    </Link>
                  ))}
                </div>
              </div>
              <NoteEditor key={q.id} id={q.id} level={q.level} />
              <Button onClick={next}>
                {index === group.length - 1 ? "完成练习" : "下一题"}
              </Button>
            </>
          ) : (
            <Button
              disabled={
                saving ||
                (Array.isArray(q.answer)
                  ? !Array.isArray(answer) || answer.length !== q.options.length
                  : answer === -1)
              }
              onClick={() => void submit()}
            >
              {saving ? "正在保存" : "提交答案"}
            </Button>
          )}
          <p className="source-label section-rule">
            {q.sourceKind === "adapted-sample"
              ? "基于官方材料改编，题干、选项或材料节选由本站调整；不是官方原题。"
              : q.sourceKind === "official-sample"
                ? "选自提供的官方结构与样题资料。解析为本站学习辅助。"
                : "本站编写的学习练习，不是官方真题。"}
          </p>
        </section>
      )}
    </>
  );
}
