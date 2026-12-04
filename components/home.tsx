"use client";
import Link from "next/link";
import { BookOpen, Layers, Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useStudy } from "./study-provider";
import { useCatalog } from "@/hooks/use-catalog";
import { masteryCounts, MASTERY_LABELS } from "@/lib/progress-core";
import type { CatalogSummary, Mastery, Vocabulary } from "@/lib/types";
import { LoadingBlock, DataError } from "./study-parts";
export function HomePage() {
  const { document, ready } = useStudy(),
    { level, scope } = document.settings;
  const index = useCatalog<Vocabulary[]>({ type: "vocabulary", level, scope });
  const summary = useCatalog<CatalogSummary>({ type: "summary" });
  if (index.error)
    return <DataError message={index.error} retry={index.retry} />;
  const counts = masteryCounts(index.data ?? [], document.records);
  const lastWord = document.sessions[`vocab-${level}`];
  const scopeIds = new Set(index.data?.map((v) => v.id));
  const today = new Set(
    document.activities
      .filter(
        (a) =>
          scopeIds.has(a.contentId) &&
          new Date(a.at).toLocaleDateString() ===
            new Date().toLocaleDateString(),
      )
      .map((a) => a.contentId),
  ).size;
  const levelCount = summary.data?.vocabulary.find(
    (r) => r.level === level,
  )?.count;
  const attempts = document.attempts.filter((a) => a.level === level),
    correct = attempts.filter((a) => a.correct).length;
  const grammarCount = summary.data?.grammar.find(
    (r) => r.level === level,
  )?.count;
  return (
    <>
      <section className="home-welcome">
        <div>
          <h1>开始今天的学习</h1>
          <p>
            从一个词、一段话开始。按自己的节奏学习新版 HSK{level}
            ，把认识的词变成会用的表达。
          </p>
          <div className="home-actions">
            <Button asChild>
              <Link
                href={
                  lastWord?.ids[0]
                    ? `/vocabulary?id=${lastWord.ids[0]}`
                    : "/vocabulary"
                }
              >
                {lastWord ? "继续上次词汇" : "学习词汇"}
              </Link>
            </Button>
          </div>
          <div className="home-quick-links">
            <Link href="/vocabulary?status=learning">学习中词汇</Link>
            <Link href="/vocabulary?favorites=1">查看收藏</Link>
            <Link href="/collections?tab=mistakes">重做错题</Link>
          </div>
          {ready && document.settings.dailyGoal > 0 && (
            <p className="small muted">
              今天手动标记过 {today} 个词 · 自定目标{" "}
              {document.settings.dailyGoal} 个
            </p>
          )}
        </div>
        <div className="home-figure">
          <strong>
            {ready ? counts.mastered : "—"}
            <span> / {index.loading ? "…" : counts.total}</span>
          </strong>
          <span>
            已掌握 · HSK{level}
            {scope === "base" ? "本级" : "累计"}词汇
          </span>
        </div>
      </section>
      {index.loading ? (
        <LoadingBlock />
      ) : (
        <>
          <div className="section-title">
            <h2>选择今天的学习内容</h2>
            <Link href="/exams">了解 HSK{level} 考试</Link>
          </div>
          <div className="study-choices">
            <Link href="/vocabulary" className="study-choice">
              <BookOpen />
              <h3>词汇与例句</h3>
              <p>查看中英泰解释、常见搭配与语境例句，随手记录理解。</p>
              <span className="choice-footer">
                本级 {levelCount ?? "…"} 个词条
              </span>
            </Link>
            <Link href="/grammar" className="study-choice">
              <Languages />
              <h3>语法与表达</h3>
              <p>理解句型、比较相近表达，在完整句子中学习用法。</p>
              <span className="choice-footer">
                {grammarCount ?? "…"} 个语法主题
              </span>
            </Link>
            <Link href="/practice" className="study-choice">
              <Layers />
              <h3>练习与运用</h3>
              <p>用分项练习检验理解，回看解析和反复出错的知识点。</p>
              <span className="choice-footer">
                {attempts.length
                  ? `已完成 ${attempts.length} 次作答`
                  : "从一组小练习开始"}
              </span>
            </Link>
          </div>
          <div className="home-lower">
            <section>
              <div className="section-title">
                <h2>你的词汇足迹</h2>
                <Link href="/stats">查看详细记录</Link>
              </div>
              <p className="small muted mb-3">
                词汇默认归入学习中，掌握后可手动标记。
              </p>
              {(Object.keys(MASTERY_LABELS) as Mastery[]).map((s) => (
                <div className="progress-line" key={s}>
                  <span>{MASTERY_LABELS[s]}</span>
                  <Progress
                    value={
                      ready && counts.total
                        ? (counts[s] / counts.total) * 100
                        : 0
                    }
                    aria-label={`${MASTERY_LABELS[s]}词汇比例`}
                  />
                  <span className="number">{ready ? counts[s] : "—"}</span>
                </div>
              ))}
            </section>
            <section className="quiet-panel">
              <h3>让学习留下痕迹</h3>
              <p>
                收藏想再看的词，记下自己的理解。所有记录都保存在此浏览器，你可以在设置里导出备份。
              </p>
              <Button variant="outline" size="sm" asChild>
                <Link href="/collections">打开笔记与收藏</Link>
              </Button>
            </section>
          </div>
          <section className="section-rule">
            <div className="section-title">
              <h2>最近练习</h2>
              <Link href="/writing">打开写作训练</Link>
            </div>
            {attempts.length ? (
              attempts
                .slice(-5)
                .reverse()
                .map((a) => (
                  <div className="recent-line" key={a.id}>
                    <span>
                      {a.type === "ordering"
                        ? "段落排序"
                        : a.type === "reading"
                          ? "阅读理解"
                          : a.type === "grammar"
                            ? "语法练习"
                            : "词汇练习"}{" "}
                      · {a.correct ? "回答正确" : "已记录错题"}
                    </span>
                    <time>
                      {new Date(a.at).toLocaleString("zh-CN", {
                        month: "numeric",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </div>
                ))
            ) : (
              <p className="muted small">
                还没有练习记录。完成一次作答后，就会显示在这里。
              </p>
            )}
          </section>
        </>
      )}
    </>
  );
}
