"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  BookOpen,
  Languages,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudy } from "./study-provider";
import { useCatalog } from "@/hooks/use-catalog";
import { useStudyTime } from "@/hooks/use-study-time";
import { masteryCounts } from "@/lib/progress-core";
import {
  chartMaximum,
  continueVocabulary,
  durationParts,
  durationText,
} from "@/lib/dashboard";
import {
  STUDY_MODULE_LABELS,
  type StudyTimeOverview,
} from "@/lib/study-time-types";
import { ScopeControl } from "./study-parts";

function TimeChart({ days }: { days: StudyTimeOverview["days"] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const plot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = plot.current;
    if (!element) return;
    const scrollToRecent = () => {
      if (
        window.matchMedia(
          "(max-width: 800px), (max-width: 1024px) and (pointer: coarse)",
        ).matches
      )
        element.scrollLeft = element.scrollWidth;
    };
    scrollToRecent();
    const observer = new ResizeObserver(scrollToRecent);
    observer.observe(element);
    return () => observer.disconnect();
  }, [days.length]);
  const maximum = chartMaximum(days.map((d) => d.seconds));
  const chosen = days.find((d) => d.date === selected);
  return (
    <figure className="overview-chart" aria-label="每日学习时长柱状图">
      <figcaption className="overview-chart-detail" aria-live="polite">
        {chosen ? (
          <>
            <span>{chosen.date.replaceAll("-", "/")}</span>
            <strong>{durationText(chosen.seconds)}</strong>
          </>
        ) : (
          <span>
            点击柱形查看当天时长
            <span className="mobile-chart-hint"> · 可左右滑动</span>
          </span>
        )}
      </figcaption>
      <div className="overview-chart-plot" ref={plot}>
        <div className="overview-chart-axis" aria-hidden="true">
          {[4, 3, 2, 1, 0].map((v) => (
            <span key={v}>{(maximum * v) / 4}</span>
          ))}
        </div>
        <div className="overview-chart-content">
          <div className="overview-chart-grid" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <i key={i} />
            ))}
          </div>
          <div
            className={`overview-chart-bars ${days.length > 7 ? "overview-chart-month" : ""}`}
          >
            {days.map((d, i) => {
              const labelVisible =
                days.length <= 7 ||
                i === 0 ||
                i === days.length - 1 ||
                (i + 1) % 5 === 0;
              return (
                <div className="overview-chart-column" key={d.date}>
                  <button
                    type="button"
                    ref={(node) => {
                      buttons.current[i] = node;
                    }}
                    aria-label={`${d.date}，学习 ${durationText(d.seconds)}`}
                    aria-pressed={d.date === selected}
                    tabIndex={
                      chosen
                        ? selected === d.date
                          ? 0
                          : -1
                        : i === days.length - 1
                          ? 0
                          : -1
                    }
                    className={`overview-chart-bar ${d.seconds ? "" : "is-zero"}`}
                    style={
                      {
                        "--study-bar-height": `${Math.max(d.seconds ? 1.5 : 0.65, (d.seconds / 60 / maximum) * 100)}%`,
                      } as CSSProperties
                    }
                    onClick={() => setSelected(d.date)}
                    onFocus={() => setSelected(d.date)}
                    onKeyDown={(e) => {
                      const next =
                        e.key === "ArrowLeft"
                          ? i - 1
                          : e.key === "ArrowRight"
                            ? i + 1
                            : e.key === "Home"
                              ? 0
                              : e.key === "End"
                                ? days.length - 1
                                : null;
                      if (next !== null) {
                        e.preventDefault();
                        buttons.current[
                          Math.max(0, Math.min(days.length - 1, next))
                        ]?.focus();
                      }
                    }}
                  >
                    <span className="overview-chart-fill" aria-hidden="true" />
                    <span className="overview-chart-tooltip">
                      {durationText(d.seconds)}
                    </span>
                  </button>
                  <span
                    className={`overview-chart-day ${labelVisible ? "" : "label-hidden"}`}
                    aria-hidden="true"
                  >
                    {d.date.slice(5).replace("-", "/")}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <span className="overview-chart-unit" aria-hidden="true">
        分钟
      </span>
    </figure>
  );
}

function TimeRows({ data }: { data: StudyTimeOverview }) {
  const date = (value: string) =>
    new Intl.DateTimeFormat("zh-CN", {
      timeZone: data.timeZone,
      month: "numeric",
      day: "numeric",
    }).format(new Date(value));
  const clock = (value: string) =>
    new Intl.DateTimeFormat("zh-CN", {
      timeZone: data.timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(value));
  return (
    <div
      className="overview-session-table"
      role="table"
      aria-label="学习时段记录"
    >
      <div className="overview-session-row overview-session-head" role="row">
        <span role="columnheader">学习内容</span>
        <span role="columnheader">开始 · 结束</span>
        <span role="columnheader">时长</span>
      </div>
      {data.recent.map((s) => (
        <div className="overview-session-row" role="row" key={s.id}>
          <div role="cell" className="overview-session-module">
            <span>{STUDY_MODULE_LABELS[s.module]}</span>
            <small>{s.level ? `HSK${s.level}` : "通用"}</small>
          </div>
          <div role="cell" className="overview-session-date">
            <time dateTime={s.startedAt}>
              {date(s.startedAt)} {clock(s.startedAt)}
            </time>
            <span aria-hidden="true">–</span>
            <time dateTime={s.endedAt}>
              {date(s.startedAt) !== date(s.endedAt)
                ? `${date(s.endedAt)} `
                : ""}
              {clock(s.endedAt)}
            </time>
          </div>
          <span
            role="cell"
            className="overview-session-duration"
            title={`${Math.floor(s.seconds)} 秒`}
          >
            {durationText(s.seconds)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function HomePage() {
  const { document, ready, updateSettings } = useStudy();
  const { level, scope } = document.settings;
  const [period, setPeriod] = useState<7 | 30>(7);
  const [offset, setOffset] = useState(0);
  const [date, setDate] = useState("");
  const time = useStudyTime(period, offset);
  const index = useCatalog<{ id: string }[]>(
    { type: "vocabulary-progress", level, scope },
    ready,
  );
  useEffect(() => {
    const update = () =>
      setDate(
        new Date().toLocaleDateString("zh-CN", {
          month: "long",
          day: "numeric",
          weekday: "long",
        }),
      );
    update();
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, []);
  const counts = masteryCounts(index.data ?? [], document.records);
  const scopeIds = new Set(index.data?.map((row) => row.id));
  const markedToday = new Set(
    document.activities
      .filter(
        (row) =>
          scopeIds.has(row.contentId) &&
          new Date(row.at).toLocaleDateString() ===
            new Date().toLocaleDateString(),
      )
      .map((row) => row.contentId),
  ).size;
  const scopeLabel = `HSK${level} · ${scope === "base" ? "本级" : "累计"}`;
  const attempts = document.attempts.filter((a) =>
    scope === "base" ? a.level === level : a.level >= 1 && a.level <= level,
  );
  const correct = attempts.filter((a) => a.correct).length;
  const percentage = counts.total
    ? Math.round((counts.mastered / counts.total) * 100)
    : 0;
  const today = durationParts(time.data?.todaySeconds ?? 0);
  const progressReady = ready && !index.loading && !index.error;
  const circleLength = 2 * Math.PI * 60;
  const lastWord = document.sessions[`vocab-${level}`];
  const rangeTotal = time.data?.totalSeconds ?? 0;
  const maxModule = Math.max(
    1,
    ...(time.data?.modules.map((m) => m.seconds) ?? []),
  );
  return (
    <div className="overview-page">
      <header className="overview-heading">
        <div>
          <h1>学习概览</h1>
          <time suppressHydrationWarning>{date}</time>
        </div>
        <Button asChild disabled={!ready}>
          <Link href={continueVocabulary(lastWord)}>
            继续学习
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </header>
      <dl className="overview-metrics">
        <div>
          <dt>今日学习</dt>
          <dd data-testid="today-study-time">
            {time.loading ? (
              <Skeleton className="h-10 w-24" />
            ) : time.error ? (
              "—"
            ) : (
              <>
                {today.value}
                <small>{today.unit}</small>
              </>
            )}
          </dd>
          <span>全部等级 · 实际学习时长</span>
        </div>
        <div>
          <dt>已掌握词汇</dt>
          <dd>
            {progressReady ? (
              <>
                {counts.mastered}
                <small>/ {counts.total.toLocaleString()}</small>
              </>
            ) : (
              <span>—</span>
            )}
          </dd>
          <span>{scopeLabel}</span>
        </div>
        <div>
          <dt>练习正确率</dt>
          <dd>
            {ready && attempts.length ? (
              <>
                {Math.round((correct / attempts.length) * 100)}
                <small>%</small>
              </>
            ) : (
              "—"
            )}
          </dd>
          <span>
            {scopeLabel} · {ready ? attempts.length : "—"} 次作答
          </span>
        </div>
      </dl>
      <nav className="overview-shortcuts" aria-label="开始学习">
        <Link href="/vocabulary">
          <BookOpen aria-hidden="true" />
          词汇学习
          <ArrowRight aria-hidden="true" />
        </Link>
        <Link href="/grammar">
          <Languages aria-hidden="true" />
          语法学习
          <ArrowRight aria-hidden="true" />
        </Link>
        <Link href="/practice">
          <ClipboardList aria-hidden="true" />
          开始练习
          <ArrowRight aria-hidden="true" />
        </Link>
        <Link href="/collections" className="overview-shortcuts-last">
          笔记与收藏
          <ArrowRight aria-hidden="true" />
        </Link>
      </nav>
      <div className="overview-primary-grid">
        <section
          className="overview-panel overview-time-panel"
          aria-labelledby="time-heading"
          aria-busy={time.loading}
        >
          <div className="overview-panel-heading">
            <div>
              <h2 id="time-heading">学习时长</h2>
              <p>
                全部等级
                {time.data && (
                  <>
                    {" "}
                    · 近 {period} 天 {durationText(rangeTotal)}
                  </>
                )}
              </p>
            </div>
            <div
              className="overview-period"
              role="group"
              aria-label="学习时长范围"
            >
              {([7, 30] as const).map((p) => (
                <button
                  type="button"
                  key={p}
                  aria-pressed={period === p}
                  onClick={() => setPeriod(p)}
                >
                  {p} 天
                </button>
              ))}
            </div>
          </div>
          {time.error ? (
            <div className="overview-load-error" role="alert">
              <p>{time.error}</p>
              <Button variant="outline" size="sm" onClick={time.retry}>
                重新读取时长
              </Button>
            </div>
          ) : time.loading || !time.data ? (
            <div className="overview-chart-loading" role="status">
              <Skeleton className="h-48 w-full" />
              <span>正在读取学习时长…</span>
            </div>
          ) : (
            <>
              <TimeChart key={period} days={time.data.days} />
              {!rangeTotal && (
                <p className="overview-empty-chart">
                  开始学习后，这里会显示你的时间足迹。
                </p>
              )}
            </>
          )}
        </section>
        <section
          className="overview-panel overview-mastery"
          aria-labelledby="mastery-heading"
        >
          <div className="overview-panel-heading">
            <div>
              <h2 id="mastery-heading">掌握进度</h2>
              <p>{scopeLabel}词汇</p>
            </div>
            <ScopeControl
              value={scope}
              onChange={(scope) => void updateSettings({ scope })}
            />
          </div>
          {index.error ? (
            <div className="overview-load-error" role="alert">
              <p>词汇进度暂时无法读取。</p>
              <Button size="sm" variant="outline" onClick={index.retry}>
                重试
              </Button>
            </div>
          ) : (
            <>
              <div
                className="overview-ring"
                role="img"
                aria-label={
                  progressReady
                    ? `${scopeLabel}，已掌握${counts.mastered}词，共${counts.total}词，${percentage}%`
                    : "词汇进度正在读取"
                }
              >
                <svg viewBox="0 0 152 152" aria-hidden="true">
                  <circle cx="76" cy="76" r="60" />
                  <circle
                    cx="76"
                    cy="76"
                    r="60"
                    strokeDasharray={`${circleLength}`}
                    strokeDashoffset={
                      circleLength *
                      (1 -
                        (progressReady && counts.total
                          ? counts.mastered / counts.total
                          : 0))
                    }
                    className="overview-ring-value"
                  />
                </svg>
                <div>
                  <strong>
                    {progressReady ? percentage : "—"}
                    <small>{progressReady ? "%" : ""}</small>
                  </strong>
                  <span>已掌握</span>
                </div>
              </div>
              <div className="overview-mastery-legend">
                <div>
                  <span>
                    <i />
                    已掌握
                  </span>
                  <strong>{progressReady ? counts.mastered : "—"}</strong>
                </div>
                <div>
                  <span>
                    <i />
                    学习中
                  </span>
                  <strong>{progressReady ? counts.learning : "—"}</strong>
                </div>
              </div>
              <Link href="/vocabulary" className="overview-subtle-link">
                查看词汇
                <ArrowRight aria-hidden="true" />
              </Link>
              {progressReady && document.settings.dailyGoal > 0 && (
                <p className="overview-goal">
                  今日标记 {markedToday} / {document.settings.dailyGoal} 词
                </p>
              )}
            </>
          )}
        </section>
      </div>
      <div className="overview-secondary-grid">
        <section
          className="overview-panel overview-sessions"
          aria-labelledby="sessions-heading"
        >
          <div className="overview-panel-heading">
            <h2 id="sessions-heading">学习时段</h2>
            <span>{time.data ? `${time.data.totalSessions} 个时段` : ""}</span>
          </div>
          {time.error ? (
            <p className="overview-inline-empty">重新读取时长后显示记录。</p>
          ) : time.loading ? (
            <Skeleton className="h-28 w-full" />
          ) : time.data?.recent.length ? (
            <TimeRows data={time.data} />
          ) : (
            <div className="overview-empty-sessions">
              <BookOpen aria-hidden="true" />
              <p>还没有学习时段</p>
              <span>进入词汇、语法或练习页面即可开始记录。</span>
              <Link href="/vocabulary">
                开始学习
                <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          )}
          {(time.data?.totalSessions ?? 0) > 8 && (
            <div className="overview-pagination">
              <span>
                第 {Math.floor(offset / 8) + 1} /{" "}
                {Math.ceil((time.data?.totalSessions ?? 0) / 8)} 页
              </span>
              <Button
                size="icon"
                variant="outline"
                aria-label="上一页学习时段"
                disabled={offset === 0 || time.loading}
                onClick={() => setOffset(Math.max(0, offset - 8))}
              >
                <ChevronLeft />
              </Button>
              <Button
                size="icon"
                variant="outline"
                aria-label="下一页学习时段"
                disabled={
                  offset + 8 >= (time.data?.totalSessions ?? 0) || time.loading
                }
                onClick={() => setOffset(offset + 8)}
              >
                <ChevronRight />
              </Button>
            </div>
          )}
        </section>
        <section
          className="overview-panel overview-distribution"
          aria-labelledby="distribution-heading"
        >
          <div className="overview-panel-heading">
            <h2 id="distribution-heading">学习分布</h2>
            <span>近 {period} 天</span>
          </div>
          {time.error ? (
            <p className="overview-inline-empty">重新读取时长后显示分布。</p>
          ) : time.loading ? (
            <Skeleton className="h-28 w-full" />
          ) : !time.data?.modules.some((m) => m.seconds > 0) ? (
            <p className="overview-inline-empty">
              有了学习记录，就能看到时间用在哪里。
            </p>
          ) : (
            <ul>
              {time.data.modules
                .filter((m) => m.seconds > 0)
                .map((m) => (
                  <li key={m.module}>
                    <div>
                      <span>{STUDY_MODULE_LABELS[m.module]}</span>
                      <strong>{durationText(m.seconds)}</strong>
                    </div>
                    <div className="overview-module-track" aria-hidden="true">
                      <span
                        style={{ width: `${(m.seconds / maxModule) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
            </ul>
          )}
          <Link href="/stats" className="overview-subtle-link">
            详细学习统计
            <ArrowRight aria-hidden="true" />
          </Link>
        </section>
      </div>
      <details className="overview-timing-note">
        <summary>
          <Info aria-hidden="true" />
          如何记录学习时间
        </summary>
        <p>
          只记录学习页面在前台且窗口获得焦点的时间。切换到后台、离开窗口或 2
          分钟没有操作时暂停；继续操作后恢复。首页、统计和设置页面不计时。同一时段在多个设备学习时，总时长不会重复相加。按当前设备时区显示，从本功能启用后开始记录。
        </p>
      </details>
    </div>
  );
}
