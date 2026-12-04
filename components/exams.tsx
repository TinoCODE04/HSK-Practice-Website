"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { useStudy } from "./study-provider";
import { useCatalog } from "@/hooks/use-catalog";
import type { Exam, ExamPartGuide, WritingTask } from "@/lib/types";
import {
  DataError,
  EmptyBlock,
  LoadingBlock,
  PageHeading,
} from "./study-parts";

const TABS = [
  ["overview", "结构总览"],
  ["listening", "听力"],
  ["reading", "阅读"],
  ["writing", "写作"],
  ["oral", "口语"],
] as const;
const sectionTab = (name: string) =>
  name === "听力" ? "listening" : name === "阅读" ? "reading" : "writing";
const validTab = (value: string | null) =>
  TABS.some(([id]) => id === value) ? value! : "overview";
type Section = Exam["sections"][number];
type Oral = {
  title: string;
  totalQuestions: number;
  totalMinutes: number;
  preparationMinutes: number;
  parts: {
    name: string;
    count: number;
    answerSeconds: number;
    preparationSeconds?: number;
    tips: string[];
  }[];
  samplePrompts: string[];
  source: { url: string; checkedAt: string };
};

function ExamOverview({
  exam,
  openPart,
}: {
  exam: Exam;
  openPart: (tab: string, index: number) => void;
}) {
  const working = exam.sections.reduce((n, s) => n + s.minutes, 0);
  return (
    <>
      <div className="exam-panel-heading">
        <h2>HSK{exam.level}笔试结构</h2>
        <p>
          <strong>{exam.totalQuestions}</strong> 题 · 约{" "}
          <strong>{exam.totalMinutes}</strong> 分钟
        </p>
      </div>
      <div className="exam-table-wrap">
        <table className="exam-structure">
          <colgroup>
            <col className="exam-col-section" />
            <col className="exam-col-part" />
            <col className="exam-col-range" />
            <col className="exam-col-count" />
            <col className="exam-col-time" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">项目</th>
              <th scope="col">部分／题型</th>
              <th scope="col">题号</th>
              <th scope="col">题数</th>
              <th scope="col">分项时间</th>
            </tr>
          </thead>
          {exam.sections.map((section) => (
            <tbody key={section.name} aria-label={section.name}>
              {section.parts.map((part, index) => (
                <tr key={part.name}>
                  {index === 0 && (
                    <th
                      scope="rowgroup"
                      rowSpan={section.parts.length}
                      className="exam-section-cell"
                    >
                      <strong>{section.name}</strong>
                      <small>{section.count}题</small>
                    </th>
                  )}
                  <td>
                    <button
                      className="exam-part-link"
                      onClick={() => openPart(sectionTab(section.name), index)}
                    >
                      <span>{part.name.split("·")[0]}</span>
                      <strong>{part.name.split("·").slice(1).join("·")}</strong>
                      <ArrowRight aria-hidden="true" />
                    </button>
                  </td>
                  <td className="exam-range">{part.guide?.range ?? "—"}</td>
                  <td className="exam-number">{part.count}</td>
                  {index === 0 && (
                    <td rowSpan={section.parts.length} className="exam-time">
                      {section.name === "听力" ? "约" : ""}
                      {section.minutes}分钟
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          ))}
          <tfoot>
            <tr>
              <th colSpan={3} scope="row">
                合计
              </th>
              <td>{exam.totalQuestions}</td>
              <td>约{exam.totalMinutes}分钟</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="exam-time-note">
        分项作答约{working}分钟；总时长约{exam.totalMinutes}
        分钟，包含填写个人信息及答题卡时间。
      </p>
      <div className="exam-overview-tips">
        <h3>备考提示</h3>
        <ul>
          {exam.tips
            .filter((t) => !t.startsWith("总时长"))
            .map((t) => (
              <li key={t}>{t}</li>
            ))}
        </ul>
      </div>
    </>
  );
}

function WritingSample({ task }: { task: WritingTask }) {
  return (
    <section className="exam-sample" aria-label="写作样题">
      <p className="exam-sample-label">
        官方写作样题 ·{" "}
        {task.minChars ? `不少于${task.minChars}字` : "使用指定词语造句"}
      </p>
      <h4>{task.title}</h4>
      <p className="exam-sample-text">{task.prompt}</p>
      {task.image && (
        <img
          className="exam-writing-image"
          src={task.image}
          alt={task.imageAlt ?? "写作样题图片"}
          loading="lazy"
        />
      )}
      {task.referenceAnswer && (
        <details className="exam-answer">
          <summary>查看样题参考句</summary>
          <p>{task.referenceAnswer}</p>
        </details>
      )}
      <details className="exam-answer exam-writing-plan">
        <summary>参考构思与自查</summary>
        <p className="exam-teaching-note">
          以下为学习建议；样题未给出全文范文的任务，不提供虚构的官方答案。
        </p>
        <h5>组织思路</h5>
        <ol>
          {task.outline.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
        <h5>提交前自查</h5>
        <ul>
          {task.checklist.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </details>
      <Button variant="outline" size="sm" asChild>
        <Link href={`/writing?task=${task.id}`}>
          打开写作训练
          <ArrowRight />
        </Link>
      </Button>
    </section>
  );
}

function QuestionSample({ guide }: { guide: ExamPartGuide }) {
  const sample = guide.sample;
  if (!sample) return <EmptyBlock title="这条样题暂时无法读取" />;
  return (
    <section className="exam-sample" aria-label="题型样题">
      <p className="exam-sample-label">{sample.label}</p>
      {sample.text && <p className="exam-sample-text">{sample.text}</p>}
      <h4>{sample.prompt}</h4>
      {sample.options && (
        <ol className="exam-sample-options">
          {sample.options.map((option, i) => (
            <li key={i}>
              <span>{String.fromCharCode(65 + i)}</span>
              <p>{option}</p>
            </li>
          ))}
        </ol>
      )}
      <details className="exam-answer">
        <summary>查看答案与解析</summary>
        <p className="exam-correct-answer">{sample.answer}</p>
        <p>{sample.explanation}</p>
      </details>
      {!!guide.practiceIds?.length && (
        <Button variant="outline" size="sm" asChild>
          <Link href={`/practice?ids=${guide.practiceIds.join(",")}`}>
            做对应练习
            <ArrowRight />
          </Link>
        </Button>
      )}
    </section>
  );
}

function SectionGuide({
  exam,
  section,
  selected,
  onSelect,
}: {
  exam: Exam;
  section: Section;
  selected: number;
  onSelect: (index: number) => void;
}) {
  const index = Math.min(selected, section.parts.length - 1),
    part = section.parts[index],
    guide = part.guide;
  const task = exam.writingTasks.find((t) => t.id === guide?.writingTaskId);
  return (
    <>
      <div className="exam-panel-heading">
        <h2>{section.name}题型</h2>
        <p>
          {section.count}题 · {section.name === "听力" ? "约" : ""}
          {section.minutes}分钟
        </p>
      </div>
      {section.name === "听力" && (
        <p className="exam-listening-note">
          这里用文字样题讲解题型。当前资料没有对应录音，可阅读文字稿与解析，暂不提供听力测验。
        </p>
      )}
      <div
        className="exam-part-nav"
        role="group"
        aria-label={`${section.name}题型选择`}
      >
        {section.parts.map((p, i) => (
          <Button
            key={p.name}
            size="sm"
            variant={i === index ? "default" : "outline"}
            aria-label={p.name}
            aria-pressed={i === index}
            onClick={() => onSelect(i)}
          >
            {p.name}
            <small>{p.count}题</small>
          </Button>
        ))}
      </div>
      {!guide ? (
        <EmptyBlock title="题型讲解暂时无法读取" />
      ) : (
        <div
          className="exam-guide-item"
          key={guide.id}
          data-guide-id={guide.id}
        >
          <header className="exam-guide-heading">
            <h3>{part.name}</h3>
            <span>
              {guide.range} · {part.count}题
            </span>
          </header>
          <div className="exam-part-body">
            {task ? (
              <WritingSample task={task} />
            ) : (
              <QuestionSample guide={guide} />
            )}
            <aside className="exam-method">
              <h4>考查重点</h4>
              <p>{guide.focus}</p>
              <h4>作答步骤</h4>
              <ol>
                {guide.steps.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
              <h4>常见失误</h4>
              <ul>
                {guide.pitfalls.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      )}
    </>
  );
}

function OralGuide({ oral }: { oral: Oral | undefined }) {
  if (!oral) return <EmptyBlock title="该级口语说明暂时无法读取" />;
  return (
    <>
      <div className="exam-panel-heading">
        <h2>{oral.title}</h2>
        <p>
          {oral.totalQuestions}题 · 约{oral.totalMinutes}分钟
        </p>
      </div>
      <p className="exam-listening-note">
        这份笔试PDF不含口语试卷。下列内容依据对应等级的独立口语样卷，准备时间共
        {oral.preparationMinutes}分钟，计入上述总时长。
      </p>
      <div className="exam-table-wrap">
        <table className="exam-oral-table">
          <thead>
            <tr>
              <th>题型</th>
              <th>题量</th>
              <th>单题准备</th>
              <th>单题作答</th>
            </tr>
          </thead>
          <tbody>
            {oral.parts.map((p) => (
              <tr key={p.name}>
                <th scope="row">{p.name}</th>
                <td>{p.count}题</td>
                <td>
                  {p.preparationSeconds
                    ? `${p.preparationSeconds / 60}分钟`
                    : "听后作答"}
                </td>
                <td>{p.answerSeconds}秒</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="exam-oral-methods">
        {oral.parts.map((p) => (
          <section key={p.name}>
            <h3>{p.name}</h3>
            <ul>
              {p.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <section className="exam-oral-topics">
        <h3>本级样题话题</h3>
        <ol>
          {oral.samplePrompts.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>
      </section>
      <p className="exam-teaching-note">
        可自行计时练习表达；本站没有对应口语录音或自动评分。
      </p>
    </>
  );
}

export function ExamsPage() {
  const { document } = useStudy(),
    level = document.settings.level,
    params = useSearchParams(),
    requested = params.get("tab");
  const [tab, setTab] = useState(() => validTab(requested)),
    [part, setPart] = useState(0);
  const exam = useCatalog<Exam>({ type: "exam", level }),
    e = exam.data;
  useEffect(() => setTab(validTab(requested)), [requested]);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0 });
  }, [level, tab, part]);
  function navigate(next: string, index = 0) {
    setTab(next);
    setPart(index);
    const url = new URL(window.location.href);
    if (next === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  const oral = e?.oral as Oral | undefined;
  return (
    <div className="exams-page">
      <PageHeading
        title="考试指南"
        description={`HSK${level} · 新版结构与样题`}
      />
      {exam.error ? (
        <DataError message={exam.error} retry={exam.retry} />
      ) : exam.loading || !e ? (
        <LoadingBlock />
      ) : (
        <>
          <Tabs
            value={tab}
            onValueChange={(value) => navigate(value)}
            className="exam-tabs"
          >
            <TabsList aria-label="考试指南分类" className="exam-tabs-list">
              {TABS.map(([id, label]) => (
                <TabsTrigger key={id} value={id}>
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="overview">
              <ExamOverview exam={e} openPart={navigate} />
            </TabsContent>
            {e.sections.map((section) => (
              <TabsContent
                key={`${level}-${section.name}`}
                value={sectionTab(section.name)}
              >
                <SectionGuide
                  exam={e}
                  section={section}
                  selected={part}
                  onSelect={setPart}
                />
              </TabsContent>
            ))}
            <TabsContent value="oral">
              <OralGuide oral={oral} />
            </TabsContent>
          </Tabs>
          <details className="exam-version">
            <summary>版本与学习说明</summary>
            <p>
              笔试依据所提供《HSK1—6级考试结构与样题》。PDF封面标注2025年12月发布、2026年7月实施；本级笔试资料从PDF第
              {e.source.pdfPage}页开始。具体报考安排以当次考试通知为准。
            </p>
            <p>
              样题与本站整理的步骤、解析和写作建议分别标明。阅读改编练习会注明改编；总时长与分项作答时间分别展示。
            </p>
            {oral && (
              <p>
                口语依据独立的本级样卷，资料核验日期：{oral.source.checkedAt}。
                <a
                  className="text-link"
                  href={oral.source.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  查看对应官方样题包
                </a>
                。
              </p>
            )}
          </details>
        </>
      )}
    </div>
  );
}
