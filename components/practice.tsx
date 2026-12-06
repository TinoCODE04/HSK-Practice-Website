"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { FilterSelect } from "./filter-select";
import { useCatalog } from "@/hooks/use-catalog";
import { useStudy } from "./study-provider";
import { shuffled } from "@/lib/progress-core";
import {
  filterPractice,
  mergePracticeSession,
  PRACTICE_DOMAINS,
  practiceDomain,
} from "@/lib/practice-core";
import {
  answerText,
  isCorrectAnswer,
  QUESTION_LABELS,
} from "@/lib/study-logic";
import type {
  Attempt,
  PracticeSession,
  Question,
  QuestionSummary,
} from "@/lib/types";
import {
  DataError,
  EmptyBlock,
  FavoriteButton,
  LoadingBlock,
  NoteEditor,
  PageHeading,
} from "./study-parts";

const TYPE_DETAILS: Record<string, string> = {
  vocabulary: "用中文释义和例句理解词语的意思",
  cloze: "结合情境选择恰当的中文词语",
  collocation: "练习动宾、修饰语等常见组合",
  grammar: "理解句式、语序与逻辑关系",
  grammar_judgment: "判断表达并学习正确说法",
  sentence_ordering: "排列词语，组成通顺的句子",
  sentence_cloze: "联系上下文，补全文章内容",
  reading: "寻找信息、理解主旨与合理推断",
  reading_cloze: "结合段落语境理解词语的准确用法",
  ordering: "利用指代、时间和逻辑排列段落",
  transcript: "阅读文字稿，不作为录音听力测验",
};
const sourceLabel = (kind: string) =>
  kind === "official-sample"
    ? "官方样题"
    : kind === "adapted-sample"
      ? "官方材料改编"
      : "原创练习";
const formatTime = (n: number) =>
  `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;
const shortDate = (s: string) =>
  new Date(s).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const LABELS: Record<string, string> = {
  ...QUESTION_LABELS,
  cloze: "语境选词",
  vocabulary: "词义理解",
};

export function PracticePage() {
  const params = useSearchParams(),
    { document, ready, savePractice } = useStudy();
  const level = document.settings.level;
  const requestedIds = params.get("ids") ?? undefined,
    knowledge = params.get("knowledge") ?? undefined;
  const section = params.get("section") ?? undefined;
  const key = `${level}:${requestedIds ?? ""}:${knowledge ?? ""}:${section ?? ""}`;
  return (
    <div className="practice-page">
      <PageHeading
        title="分项练习"
        description={`HSK${level} · 学词汇，练表达，读懂中文`}
      />
      {!ready ? (
        <LoadingBlock />
      ) : (
        <PracticeWorkspace
          key={key}
          level={level}
          requestedIds={requestedIds}
          knowledge={knowledge}
          section={section}
          savePractice={savePractice}
        />
      )}
    </div>
  );
}
type SavePractice = ReturnType<typeof useStudy>["savePractice"];
function PracticeWorkspace({
  level,
  requestedIds,
  knowledge,
  section,
  savePractice,
}: {
  level: number;
  requestedIds?: string;
  knowledge?: string;
  section?: string;
  savePractice: SavePractice;
}) {
  const { document } = useStudy();
  const index = useCatalog<QuestionSummary[]>({
    type: "question-index",
    level,
    ...(requestedIds ? { ids: requestedIds } : {}),
  });
  const [tab, setTab] = useState(section === "reading" ? "reading" : "all");
  const [type, setType] = useState("all"),
    [status, setStatus] = useState("all"),
    [source, setSource] = useState("all");
  const [count, setCount] = useState(10),
    [order, setOrder] = useState("random"),
    [timed, setTimed] = useState(false);
  const [active, setActive] = useState<PracticeSession | null>(null),
    [starting, setStarting] = useState(false),
    [startError, setStartError] = useState("");
  const sessions = Object.values(document.practiceSessions ?? {})
    .filter((s) => s.level === level)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const resumable = sessions.find((s) => !s.completed);
  const rows = index.data ?? [];
  const filtered = useMemo(
    () =>
      filterPractice(rows, document, {
        domain:
          section === "transcript"
            ? "transcript"
            : tab === "history"
              ? "all"
              : tab,
        type,
        status,
        source,
        knowledge,
      }),
    [rows, document, tab, type, status, source, knowledge, section],
  );
  const domainRows = useMemo(
    () =>
      filterPractice(rows, document, {
        domain: tab,
        type: "all",
        status,
        source,
        knowledge,
      }),
    [rows, document, tab, status, source, knowledge],
  );
  const types = Array.from(new Set(domainRows.map((q) => q.type)));
  const bankIds = useMemo(() => new Set(rows.map((q) => q.id)), [rows]);
  const attempted = new Set(
    document.attempts
      .filter((a) => bankIds.has(a.questionId))
      .map((a) => a.questionId),
  );
  const availableCount = Math.min(count, filtered.length);
  const limited = !!(requestedIds || knowledge || section);
  async function start(ids?: string[]) {
    if (starting) return;
    const selected =
      ids ??
      (order === "random" ? shuffled(filtered) : filtered)
        .slice(0, count)
        .map((q) => q.id);
    if (!selected.length) return;
    setStarting(true);
    setStartError("");
    const now = new Date().toISOString();
    const session: PracticeSession = {
      id: `practice-${crypto.randomUUID()}`,
      level,
      questionIds: selected.slice(0, 100),
      index: 0,
      answers: {},
      attemptIds: {},
      answerAt: {},
      positionAt: now,
      elapsed: 0,
      timed,
      completed: false,
      createdAt: now,
      updatedAt: now,
    };
    const saved = await savePractice(session);
    setStarting(false);
    if (saved) setActive(session);
    else setStartError("练习尚未创建成功，请重试。原有记录已保留。");
  }
  function openSession(s: PracticeSession) {
    setActive(s);
  }
  if (active)
    return (
      <PracticeRunner
        key={active.id}
        initial={active}
        onBack={() => setActive(null)}
        onRetry={(ids) => void start(ids)}
      />
    );
  return index.error ? (
    <DataError message={index.error} retry={index.retry} />
  ) : index.loading ? (
    <LoadingBlock />
  ) : (
    <>
      {limited && (
        <div className="practice-context">
          <span>
            {requestedIds
              ? "已指定练习题目"
              : knowledge
                ? "正在练习当前语法相关题目"
                : section === "reading"
                  ? "阅读专项练习"
                  : "文字稿学习"}
          </span>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/practice">
              查看本级全部练习
              <X />
            </Link>
          </Button>
        </div>
      )}
      {section === "transcript" && (
        <p className="practice-notice">
          当前题库没有配套听力录音，不用文字或设备朗读代替听力考试。可先到考试指南阅读听力题型与样题文字稿。
        </p>
      )}
      {resumable && (
        <div className="practice-resume">
          <div>
            <strong>继续上次练习</strong>
            <span>
              {Object.keys(resumable.attemptIds).length} /{" "}
              {resumable.questionIds.length}题已提交 ·{" "}
              {shortDate(resumable.updatedAt)}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => openSession(resumable)}
          >
            继续练习
            <ArrowRight />
          </Button>
        </div>
      )}
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value);
          setType("all");
        }}
        className="practice-tabs"
      >
        <TabsList aria-label="练习分类" className="practice-tabs-list">
          {PRACTICE_DOMAINS.map((d) => (
            <TabsTrigger key={d.id} value={d.id}>
              {d.label}
              <small>
                {
                  rows.filter(
                    (q) => d.id === "all" || practiceDomain(q.type) === d.id,
                  ).length
                }
              </small>
            </TabsTrigger>
          ))}
          <TabsTrigger value="history">练习记录</TabsTrigger>
        </TabsList>
        <TabsContent value={tab}>
          {tab === "history" ? (
            <PracticeHistory sessions={sessions} onOpen={openSession} />
          ) : (
            <>
              <div className="practice-section-title">
                <h2>
                  {PRACTICE_DOMAINS.find((d) => d.id === tab)?.description}
                </h2>
                <span>
                  本级 {rows.length} 题 · 已做 {attempted.size} 题
                </span>
              </div>
              <div className="practice-filters">
                <FilterSelect
                  label="练习范围"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "all", label: "全部题目" },
                    { value: "unseen", label: "还没做过" },
                    { value: "mistakes", label: "待巩固错题" },
                    { value: "favorite", label: "收藏题目" },
                  ]}
                />
                <FilterSelect
                  label="题目来源"
                  value={source}
                  onChange={setSource}
                  options={[
                    { value: "all", label: "全部来源" },
                    { value: "original", label: "原创练习" },
                    { value: "official-sample", label: "官方样题" },
                    { value: "adapted-sample", label: "官方材料改编" },
                  ]}
                />
                <FilterSelect
                  label="出题顺序"
                  value={order}
                  onChange={setOrder}
                  options={[
                    { value: "random", label: "随机顺序" },
                    { value: "ordered", label: "按题库顺序" },
                  ]}
                />
              </div>
              <div
                className="practice-type-grid"
                role="group"
                aria-label="选择练习题型"
              >
                <button
                  className={`practice-type ${type === "all" ? "is-selected" : ""}`}
                  aria-pressed={type === "all"}
                  onClick={() => setType("all")}
                >
                  <span>
                    <strong>混合练习</strong>
                    <small>按当前范围组合不同题型</small>
                  </span>
                  <span className="practice-type-count">
                    {domainRows.length}题<ChevronRight />
                  </span>
                </button>
                {types.map((t) => (
                  <button
                    key={t}
                    className={`practice-type ${type === t ? "is-selected" : ""}`}
                    aria-pressed={type === t}
                    onClick={() => setType(t)}
                  >
                    <span>
                      <strong>{LABELS[t] ?? t}</strong>
                      <small>{TYPE_DETAILS[t]}</small>
                    </span>
                    <span className="practice-type-count">
                      {domainRows.filter((q) => q.type === t).length}题
                      <ChevronRight />
                    </span>
                  </button>
                ))}
              </div>
              <div className="practice-start-row">
                <div className="practice-count">
                  <label htmlFor="question-count">每组题量</label>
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
                  <span>题</span>
                </div>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={timed}
                    onChange={(e) => setTimed(e.target.checked)}
                  />
                  记录练习用时
                </label>
                <span className="practice-selection-count" role="status">
                  筛选到 {filtered.length} 题
                  {filtered.length > 0
                    ? ` · 本组练习 ${availableCount} 题`
                    : ""}
                </span>
                <Button
                  disabled={!filtered.length || starting}
                  onClick={() => void start()}
                >
                  {starting ? "正在准备" : "开始练习"}
                  <ArrowRight />
                </Button>
              </div>
              {!filtered.length && (
                <EmptyBlock
                  title="当前范围没有题目"
                  description={
                    status === "favorite"
                      ? "可在答题页面点击星标收藏题目，再回来练习。"
                      : status === "mistakes"
                        ? "目前没有需要巩固的错题。可切换到全部题目或还没做过。"
                        : "试试切换分类、题型、范围或来源。"
                  }
                />
              )}
              {startError && (
                <p role="alert" className="practice-error">
                  {startError}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void start()}
                  >
                    重试
                  </Button>
                </p>
              )}
              <div className="practice-help">
                <h3>怎样练得更扎实</h3>
                <p>
                  先独立作答，再看解析；不只记住正确选项，也留意其他表达为什么不合适。把自己的例句写进笔记，之后可从收藏或错题重新练习。
                </p>
                <div>
                  <Link href="/collections?tab=mistakes">
                    查看错题本
                    <ArrowRight />
                  </Link>
                  <Link href="/exams">
                    查看本级考试题型
                    <ArrowRight />
                  </Link>
                </div>
                <small>
                  这里记录学习练习的正确率，不作为官方考试成绩；没有录音的范围不提供听力测验。
                </small>
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}

function PracticeHistory({
  sessions,
  onOpen,
}: {
  sessions: PracticeSession[];
  onOpen: (s: PracticeSession) => void;
}) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(sessions.length / 10));
  const currentPage = Math.min(page, pages - 1);
  const { document } = useStudy(),
    byId = new Map(document.attempts.map((a) => [a.id, a]));
  return (
    <section className="practice-history">
      <h2>最近练习</h2>
      <p className="muted small">
        练习组与答案保存在当前浏览器；可在设置中随个人记录一起导出。
      </p>
      {!sessions.length ? (
        <EmptyBlock
          title="还没有练习记录"
          description="先完成一组练习，之后可以在这里继续或回看。"
        />
      ) : (
        <ul>
          {sessions.slice(currentPage * 10, currentPage * 10 + 10).map((s) => {
            const answers = Object.values(s.attemptIds)
              .map((id) => byId.get(id))
              .filter(Boolean);
            return (
              <li key={s.id}>
                <div>
                  <strong>
                    {s.completed ? "已完成" : "进行中"} · {s.questionIds.length}
                    题
                  </strong>
                  <span>
                    {shortDate(s.updatedAt)} · 已答{answers.length}题 · 答对
                    {answers.filter((a) => a!.correct).length}题
                    {s.timed ? ` · 用时${formatTime(s.elapsed)}` : ""}
                  </span>
                </div>
                <Button variant="outline" size="sm" onClick={() => onOpen(s)}>
                  {s.completed ? "回看练习" : "继续练习"}
                  <ArrowRight />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {sessions.length > 10 && (
        <div className="practice-history-pagination">
          <Button
            variant="outline"
            size="sm"
            disabled={!currentPage}
            onClick={() => setPage(currentPage - 1)}
          >
            上一页
          </Button>
          <span>
            {currentPage + 1} / {pages}页
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage >= pages - 1}
            onClick={() => setPage(currentPage + 1)}
          >
            下一页
          </Button>
        </div>
      )}
    </section>
  );
}

function PracticeRunner({
  initial,
  onBack,
  onRetry,
}: {
  initial: PracticeSession;
  onBack: () => void;
  onRetry: (ids: string[]) => void;
}) {
  const { document: progress, savePractice } = useStudy();
  const [session, setSession] = useState(initial),
    current = useRef(initial);
  const [busy, setBusy] = useState(false),
    locked = useRef(false),
    [failed, setFailed] = useState(false);
  const [pendingWrites, setPendingWrites] = useState(0);
  const pendingAttempt = useRef<Attempt | undefined>(undefined);
  const [paused, setPaused] = useState(false),
    [seconds, setSeconds] = useState(initial.elapsed),
    [review, setReview] = useState(false);
  const baseTime = useRef(initial.elapsed),
    started = useRef<number | null>(
      initial.timed && !initial.completed ? Date.now() : null,
    );
  const bank = useCatalog<Question[]>({
    type: "questions",
    level: initial.level,
    ids: initial.questionIds.join(","),
  });
  const questionMap = useMemo(
    () => new Map(bank.data?.map((q) => [q.id, q]) ?? []),
    [bank.data],
  );
  const group = initial.questionIds.map((id) => questionMap.get(id));
  const q = group[session.index];
  const byAttempt = useMemo(
    () => new Map(progress.attempts.map((a) => [a.id, a])),
    [progress.attempts],
  );
  const attempt = q ? byAttempt.get(session.attemptIds[q.id]) : undefined;
  const submitted = !!attempt;
  const answer = q
    ? (session.answers[q.id] ?? (Array.isArray(q.answer) ? [] : -1))
    : -1;
  const results = session.questionIds.map((id) =>
    byAttempt.get(session.attemptIds[id]),
  );
  const answered = results.filter(Boolean).length,
    score = results.filter((a) => a?.correct).length;
  const heading = useRef<HTMLHeadingElement>(null);
  const elapsed = useCallback(
    () =>
      Math.floor(
        baseTime.current +
          (started.current === null
            ? 0
            : (Date.now() - started.current) / 1000),
      ),
    [],
  );
  const persist = useCallback(
    async (next: PracticeSession, a?: Attempt) => {
      setPendingWrites((n) => n + 1);
      const ok = await savePractice(next, a);
      setFailed(!ok);
      setPendingWrites((n) => n - 1);
      return ok;
    },
    [savePractice],
  );
  const change = useCallback(
    async (patch: Partial<PracticeSession> = {}, a?: Attempt) => {
      const at = new Date(
        Math.max(Date.now(), Date.parse(current.current.updatedAt) + 1),
      ).toISOString();
      const answerAt = { ...current.current.answerAt };
      if (patch.answers)
        for (const [id, answer] of Object.entries(patch.answers))
          if (
            JSON.stringify(answer) !==
            JSON.stringify(current.current.answers[id])
          )
            answerAt[id] = at;
      const next = {
        ...current.current,
        ...patch,
        answerAt,
        ...(patch.index !== undefined ? { positionAt: at } : {}),
        elapsed: elapsed(),
        updatedAt: at,
      };
      current.current = next;
      setSession(next);
      return persist(next, a);
    },
    [elapsed, persist],
  );
  const savedSession = progress.practiceSessions?.[initial.id];
  useEffect(() => {
    if (!savedSession) return;
    const merged = mergePracticeSession(
      savedSession,
      current.current,
      progress.attempts,
    );
    if (JSON.stringify(merged) !== JSON.stringify(current.current)) {
      current.current = merged;
      setSession(merged);
      if (merged.elapsed > elapsed()) {
        baseTime.current = merged.elapsed;
        if (started.current !== null) started.current = Date.now();
        setSeconds(merged.elapsed);
      }
    }
    if (merged.completed) {
      started.current = null;
      baseTime.current = merged.elapsed;
      setSeconds(merged.elapsed);
    }
  }, [savedSession, progress.attempts, elapsed]);
  useEffect(() => {
    if (!initial.timed || initial.completed) return;
    const tick = setInterval(() => {
      setSeconds(elapsed());
      if (
        started.current !== null &&
        !locked.current &&
        !pendingAttempt.current &&
        Math.floor(elapsed()) % 10 === 0
      )
        void change();
    }, 1000);
    const hide = () => {
      if (window.document.hidden && started.current !== null) {
        baseTime.current = elapsed();
        started.current = null;
        setPaused(true);
        if (!locked.current && !pendingAttempt.current) void change();
      }
    };
    window.document.addEventListener("visibilitychange", hide);
    const checkpoint = () => {
      if (!locked.current && !pendingAttempt.current)
        void savePractice({
          ...current.current,
          elapsed: elapsed(),
          updatedAt: new Date().toISOString(),
        });
    };
    window.addEventListener("pagehide", checkpoint);
    return () => {
      clearInterval(tick);
      window.document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", checkpoint);
      checkpoint();
    };
  }, [initial.timed, initial.completed, change, elapsed, savePractice]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [q?.id, review]);
  async function pauseOrResume() {
    if (locked.current || pendingAttempt.current) return;
    if (paused) {
      started.current = Date.now();
      setPaused(false);
    } else {
      baseTime.current = elapsed();
      started.current = null;
      setPaused(true);
      await change();
    }
  }
  function select(i: number) {
    if (
      !q ||
      submitted ||
      busy ||
      paused ||
      pendingAttempt.current ||
      session.completed
    )
      return;
    const previousAnswer = current.current.answers[q.id];
    const value = Array.isArray(q.answer)
      ? [...(Array.isArray(previousAnswer) ? previousAnswer : []), i].filter(
          (n, j, a) => a.indexOf(n) === j,
        )
      : i;
    void change({ answers: { ...current.current.answers, [q.id]: value } });
  }
  async function submit() {
    if (!q || locked.current || paused || submitted || session.completed)
      return;
    const value = current.current.answers[q.id];
    if (
      value === undefined ||
      (Array.isArray(q.answer) &&
        (!Array.isArray(value) || value.length !== q.options.length))
    )
      return;
    locked.current = true;
    setBusy(true);
    const a: Attempt = {
      id: `${session.id}:${q.id}`,
      questionId: q.id,
      level: q.level,
      type: q.type,
      answer: value,
      correct: isCorrectAnswer(value, q.answer),
      at: new Date().toISOString(),
    };
    pendingAttempt.current = a;
    const ok = await change(
      { attemptIds: { ...current.current.attemptIds, [q.id]: a.id } },
      a,
    );
    if (ok) pendingAttempt.current = undefined;
    locked.current = false;
    setBusy(false);
  }
  async function retrySave() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    const ok = await persist(
      {
        ...current.current,
        elapsed: elapsed(),
        updatedAt: new Date().toISOString(),
      },
      pendingAttempt.current,
    );
    if (ok) pendingAttempt.current = undefined;
    locked.current = false;
    setBusy(false);
  }
  async function go(index: number) {
    if (
      index < 0 ||
      index >= group.length ||
      locked.current ||
      pendingAttempt.current
    )
      return;
    await change({ index });
  }
  async function finish() {
    if (answered !== group.length || locked.current || pendingAttempt.current)
      return;
    baseTime.current = elapsed();
    started.current = null;
    await change({ completed: true });
    setReview(false);
  }
  async function leave() {
    if (locked.current || pendingAttempt.current) return;
    baseTime.current = elapsed();
    started.current = null;
    if (await change()) onBack();
  }
  const canSubmit =
    !submitted &&
    !session.completed &&
    (Array.isArray(q?.answer)
      ? Array.isArray(answer) && answer.length === q.options.length
      : typeof answer === "number" && answer >= 0);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        target.closest(
          "input,textarea,select,[contenteditable=true],[role=combobox],[role=dialog]",
        )
      )
        return;
      if (!q || paused || busy || failed || (session.completed && !review))
        return;
      const n = /^[a-z]$/i.test(e.key)
        ? e.key.toUpperCase().charCodeAt(0) - 65
        : /^[1-9]$/.test(e.key)
          ? Number(e.key) - 1
          : -1;
      if (n >= 0 && n < q.options.length && !submitted) {
        e.preventDefault();
        select(n);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        void go(session.index - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        void go(session.index + 1);
      } else if (
        e.key === "Enter" &&
        (!target.closest("button,a,summary") || target.closest(".quiz-option"))
      ) {
        e.preventDefault();
        if (canSubmit) void submit();
        else if (submitted && session.index < group.length - 1)
          void go(session.index + 1);
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  if (bank.error)
    return (
      <>
        <DataError message={bank.error} retry={bank.retry} />
        <Button variant="outline" onClick={onBack}>
          返回练习设置
        </Button>
      </>
    );
  if (bank.loading) return <LoadingBlock />;
  if (group.some((q) => !q))
    return (
      <>
        <EmptyBlock
          title="这组练习中有题目暂时无法读取"
          description="已保存的答案仍保留，请稍后重试或返回重新选择。"
        />
        <Button variant="outline" onClick={bank.retry}>
          重新读取
        </Button>
        <Button variant="ghost" onClick={onBack}>
          返回练习设置
        </Button>
      </>
    );
  const saveStatus = (
    <span className="practice-save-status" role="status">
      {busy || pendingWrites
        ? "正在保存进度"
        : failed
          ? "进度未保存"
          : "进度已保存"}
    </span>
  );
  const failure = failed && (
    <div className="practice-error" role="alert">
      保存失败，当前选择仍保留。请重试后继续。
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => void retrySave()}
      >
        重试保存
      </Button>
    </div>
  );
  if (session.completed && !review)
    return (
      <section className="practice-result">
        {failure}
        <div className="practice-result-heading">
          <Check />
          <div>
            <h2>本组练习完成</h2>
            <p>
              答对 {score} / {group.length} 题 · 正确率{" "}
              {Math.round((score / group.length) * 100)}%
              {session.timed ? ` · 用时 ${formatTime(session.elapsed)}` : ""}
            </p>
          </div>
          {saveStatus}
        </div>
        <p className="muted small">
          这里显示本组首次提交的结果。重做会建立新的练习组，保留原来的错题历史。
        </p>
        <div className="practice-result-actions">
          <Button
            onClick={() => {
              setReview(true);
              void go(0);
            }}
          >
            逐题回看
            <ArrowRight />
          </Button>
          <Button
            variant="outline"
            disabled={score === group.length || failed}
            onClick={() =>
              onRetry(
                session.questionIds.filter(
                  (_, i) => results[i] && !results[i]!.correct,
                ),
              )
            }
          >
            只练本组错题
          </Button>
          <Button variant="ghost" onClick={onBack}>
            返回练习设置
          </Button>
        </div>
        <div className="practice-result-list">
          {group.map((q, i) => (
            <button
              key={q!.id}
              onClick={() => {
                setReview(true);
                void go(i);
              }}
            >
              <span
                className={`practice-question-number ${results[i]?.correct ? "is-correct" : "is-wrong"}`}
              >
                {i + 1}
              </span>
              <span>
                <strong>{q!.prompt}</strong>
                <small>
                  {LABELS[q!.type] ?? q!.type} ·{" "}
                  {results[i]?.correct ? "回答正确" : "需要巩固"}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
      </section>
    );
  return (
    <section className="practice-runner">
      <div className="practice-run-toolbar">
        <Button
          variant="ghost"
          size="sm"
          disabled={busy || !!pendingAttempt.current}
          onClick={() => void leave()}
        >
          <ArrowLeft />
          {session.completed ? "返回练习设置" : "暂停并返回"}
        </Button>
        <span className="practice-position">
          第 {session.index + 1} / {group.length} 题 · 已提交 {answered} 题
        </span>
        <div>
          {session.timed && (
            <>
              <span className="timer-display">
                <Clock3 />
                {formatTime(seconds)}
              </span>
              {!session.completed && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || failed}
                  onClick={() => void pauseOrResume()}
                >
                  {paused ? <Play /> : <Pause />}
                  {paused ? "继续" : "暂停"}
                </Button>
              )}
            </>
          )}
          {saveStatus}
        </div>
      </div>
      <div
        className="practice-progress"
        role="progressbar"
        aria-label="已提交题目"
        aria-valuemin={0}
        aria-valuemax={group.length}
        aria-valuenow={answered}
      >
        <span style={{ width: `${(answered / group.length) * 100}%` }} />
      </div>
      {failure}
      {paused ? (
        <div className="practice-paused">
          <Pause />
          <h2>练习已暂停</h2>
          <p>答案与当前位置已保留，暂停期间不计时。</p>
          <Button onClick={() => void pauseOrResume()}>
            继续练习
            <Play />
          </Button>
        </div>
      ) : (
        <div className="practice-run-layout">
          <article
            className="quiz-panel practice-question"
            aria-label="当前题目"
          >
            <div className="practice-question-meta">
              <span>
                HSK{q!.level} · {LABELS[q!.type] ?? q!.type}
                {q!.skill ? ` · ${q!.skill}` : ""}
              </span>
              <Badge variant="outline">{sourceLabel(q!.sourceKind)}</Badge>
              <FavoriteButton id={q!.id} level={q!.level} />
            </div>
            {q!.passage && <div className="passage">{q!.passage}</div>}
            {q!.image && (
              <img src={q!.image} alt="题目配图" className="question-image" />
            )}
            <h2 ref={heading} tabIndex={-1} className="quiz-prompt">
              {q!.prompt}
            </h2>
            {Array.isArray(q!.answer) && (
              <div className="practice-ordering">
                <p>
                  按顺序点击下面的句子或段落。未提交前可移除某一项或撤销重排。
                </p>
                <div className="ordering-line" aria-label="当前排列">
                  {(Array.isArray(answer) ? answer : []).map((n, i) => (
                    <button
                      disabled={submitted || busy || failed}
                      key={n}
                      className="ordering-slot"
                      aria-label={`移除第${i + 1}项${String.fromCharCode(65 + n)}`}
                      onClick={() =>
                        void change({
                          answers: {
                            ...current.current.answers,
                            [q!.id]: (answer as number[]).filter(
                              (x) => x !== n,
                            ),
                          },
                        })
                      }
                    >
                      {String.fromCharCode(65 + n)}
                      {!submitted && <X />}
                    </button>
                  ))}
                  {!submitted && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={
                          busy ||
                          failed ||
                          !Array.isArray(answer) ||
                          !answer.length
                        }
                        onClick={() =>
                          void change({
                            answers: {
                              ...current.current.answers,
                              [q!.id]: (answer as number[]).slice(0, -1),
                            },
                          })
                        }
                      >
                        <RotateCcw />
                        撤销一步
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={
                          busy ||
                          failed ||
                          !Array.isArray(answer) ||
                          !answer.length
                        }
                        onClick={() =>
                          void change({
                            answers: {
                              ...current.current.answers,
                              [q!.id]: [],
                            },
                          })
                        }
                      >
                        清除顺序
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}
            <div className="quiz-options">
              {q!.options.map((option, i) => {
                const selected = Array.isArray(answer)
                  ? answer.includes(i)
                  : answer === i;
                const correct =
                  submitted && !Array.isArray(q!.answer) && q!.answer === i;
                const wrong =
                  submitted &&
                  !attempt?.correct &&
                  selected &&
                  !Array.isArray(q!.answer);
                return (
                  <button
                    key={i}
                    className={`quiz-option ${selected ? "selected" : ""} ${correct ? "correct" : ""} ${wrong ? "incorrect" : ""}`}
                    disabled={submitted || busy || failed || session.completed}
                    aria-pressed={selected}
                    onClick={() => select(i)}
                  >
                    <span className="option-letter">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="practice-option-text">{option}</span>
                    <span className="practice-option-state">
                      {correct
                        ? "正确答案"
                        : wrong
                          ? "你的选择"
                          : Array.isArray(answer) && selected
                            ? `第${answer.indexOf(i) + 1}项`
                            : selected
                              ? "已选择"
                              : ""}
                    </span>
                  </button>
                );
              })}
            </div>
            {submitted && (
              <div className="answer-explanation" role="status">
                <strong>
                  {attempt!.correct ? "回答正确" : "这道题需要再看看"}
                </strong>
                <p>你的答案：{answerText(q!.options, attempt!.answer)}</p>
                <p className="practice-reference-answer">
                  参考答案：{answerText(q!.options, q!.answer)}
                </p>
                <p className="prose">{q!.explanation}</p>
                {q!.optionExplanations && (
                  <details className="practice-option-explanations" open>
                    <summary>逐项解析</summary>
                    <ul>
                      {q!.optionExplanations.map((ex, i) => (
                        <li key={i}>
                          <span>{String.fromCharCode(65 + i)}</span>
                          <p>{ex}</p>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {!!q!.relatedIds?.length && (
                  <div className="practice-related">
                    {q!.relatedIds.map((id) => (
                      <Link
                        key={id}
                        href={
                          id.startsWith("v-")
                            ? `/vocabulary?id=${id}`
                            : `/grammar?id=${id}`
                        }
                      >
                        查看相关{id.startsWith("v-") ? "词汇" : "语法"}
                        <ArrowRight />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="practice-answer-actions">
              <Button
                variant="outline"
                disabled={!session.index || busy || failed}
                onClick={() => void go(session.index - 1)}
              >
                <ArrowLeft />
                上一题
              </Button>
              {!submitted && !session.completed && (
                <Button
                  disabled={!canSubmit || busy || failed}
                  onClick={() => void submit()}
                >
                  {busy ? "正在保存" : "提交答案"}
                  <Check />
                </Button>
              )}
              {session.index < group.length - 1 ? (
                <Button
                  variant={submitted ? "default" : "outline"}
                  disabled={busy || failed}
                  onClick={() => void go(session.index + 1)}
                >
                  下一题
                  <ArrowRight />
                </Button>
              ) : (
                !session.completed && (
                  <Button
                    disabled={answered !== group.length || busy || failed}
                    onClick={() => void finish()}
                  >
                    完成练习
                    <Check />
                  </Button>
                )
              )}
              {session.completed && (
                <Button onClick={() => setReview(false)}>返回本组结果</Button>
              )}
            </div>
            <p className="practice-keyboard-hint">
              A—{String.fromCharCode(64 + q!.options.length)} 或数字键选择 ·
              左右键换题 · Enter 提交（输入笔记时不启用）
            </p>
            {submitted && (
              <details className="practice-note">
                <summary>记录这道题的学习笔记</summary>
                <NoteEditor key={q!.id} id={q!.id} level={q!.level} compact />
              </details>
            )}
          </article>
          <aside className="practice-question-nav">
            <h3>本组题目</h3>
            <p>
              {score}题正确 · {answered - score}题需巩固
            </p>
            <div>
              {session.questionIds.map((id, i) => {
                const a = results[i];
                return (
                  <button
                    className={`practice-question-number ${a ? (a.correct ? "is-correct" : "is-wrong") : ""} ${i === session.index ? "is-current" : ""}`}
                    key={id}
                    disabled={busy || failed}
                    aria-current={i === session.index ? "step" : undefined}
                    aria-label={`第${i + 1}题，${a ? (a.correct ? "正确" : "错误") : "未提交"}`}
                    onClick={() => void go(i)}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <p className="practice-nav-legend">
              未提交　<span>正确</span>　<span>需巩固</span>
            </p>
            {!session.completed && (
              <>
                <Button
                  variant="outline"
                  disabled={answered !== group.length || busy || failed}
                  onClick={() => void finish()}
                >
                  完成本组练习
                </Button>
                <small>
                  {answered === group.length
                    ? "全部题目已提交，可以查看结果。"
                    : `还有${group.length - answered}题未提交，可点击题号继续。`}
                </small>
              </>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
