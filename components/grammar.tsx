"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { grammarDisplayText as displayGrammar } from "@/lib/grammar-display";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Search,
  BookOpen,
} from "lucide-react";
import { useCatalog } from "@/hooks/use-catalog";
import { normalizeSearch } from "@/lib/progress-core";
import type { Grammar, GrammarSummary, Level } from "@/lib/types";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { FilterSelect } from "./filter-select";
import { KnowledgeLinks } from "./knowledge-links";
import { useStudy } from "./study-provider";
import {
  DataError,
  EmptyBlock,
  ExampleList,
  FavoriteButton,
  LanguageControls,
  LoadingBlock,
  MasteryControls,
  NoteEditor,
} from "./study-parts";

export function GrammarPage() {
  const { document, ready, updateSettings } = useStudy(),
    level = document.settings.level,
    params = useSearchParams();
  const selectedId = params.get("id") ?? "",
    selected = selectedId.startsWith(`g${level}-`) ? selectedId : "";
  const [query, setQuery] = useState(""),
    [debounced, setDebounced] = useState(""),
    [category, setCategory] = useState("全部");
  const directory = useCatalog<GrammarSummary[]>(
    { type: "grammar-rows", level },
    ready,
  );
  const searchResults = useCatalog<GrammarSummary[]>(
    { type: "grammar-rows", level, q: debounced },
    ready && !!debounced,
  );
  const catalog = debounced ? searchResults : directory;
  const detail = useCatalog<Grammar>(
    {
      type: "grammar-row",
      id: selected,
      point: params.get("point") ?? undefined,
    },
    ready && !!selected,
  );
  const readerTop = useRef<HTMLDivElement>(null),
    lastTopic = useRef("");
  const observedRoute = useRef<{ id: string | null; level: number }>({
    id: null,
    level,
  });
  useEffect(() => {
    if (!ready) return;
    const previous = observedRoute.current,
      incoming = selectedId !== previous.id;
    observedRoute.current = { id: selectedId, level };
    const target = Number(
      selectedId.match(/^g([456])-\d{3}(?:-r-[a-f0-9]+)?$/)?.[1],
    );
    if (incoming && target && target !== level) {
      void updateSettings({ level: target as Level });
    } else if (
      !incoming &&
      previous.level !== level &&
      target &&
      target !== level
    ) {
      const url = new URL(window.location.href);
      url.searchParams.delete("id");
      url.searchParams.delete("point");
      window.history.replaceState(null, "", url);
    }
  }, [ready, selectedId, level, updateSettings]);
  useEffect(() => setCategory("全部"), [level]);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 180);
    return () => clearTimeout(timer);
  }, [query]);
  const categories = useMemo(
    () => [
      ...new Set((directory.data ?? []).map((g) => g.category.split("·")[0])),
    ],
    [directory.data],
  );
  const rows = (catalog.data ?? []).filter(
    (g) => category === "全部" || g.category.split("·")[0] === category,
  );
  const catalogGrid = useRef<HTMLDivElement>(null);
  const rowKey = rows.map((row) => row.id).join(",");
  useLayoutEffect(() => {
    const grid = catalogGrid.current;
    if (!grid) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const titles = Array.from(
        grid.querySelectorAll<HTMLElement>(".grammar-topic-copy strong"),
      );
      const height = Math.ceil(
        Math.max(
          144,
          ...titles.map((el) => el.getBoundingClientRect().height + 57),
        ),
      );
      const value = `${height}px`;
      if (grid.style.getPropertyValue("--grammar-card-height") !== value)
        grid.style.setProperty("--grammar-card-height", value);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    void window.document.fonts.ready.then(measure);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [rowKey, selected]);
  const current = detail.data,
    points = current?.points ?? [];
  const matching = points.find((p) =>
    normalizeSearch(
      [p.title, p.sourceForm, p.pattern, p.zh, p.en, p.th].join(" "),
    ).includes(catalog.normalizedQuery ?? normalizeSearch(debounced)),
  );
  const point =
    points.find((p) => p.id === params.get("point")) ??
    (debounced ? matching : undefined) ??
    points[0];
  const pointIndex = point ? points.indexOf(point) : 0;
  useEffect(() => {
    if (point && (params.get("point") || debounced)) {
      window.document
        .getElementById(`grammar-lesson-${point.id}`)
        ?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [point, params, debounced]);
  function navigate(topicId: string, pointId?: string) {
    const url = new URL(window.location.href);
    if (topicId) {
      url.searchParams.set("id", topicId);
    } else {
      url.searchParams.delete("id");
    }
    if (pointId) url.searchParams.set("point", pointId);
    else url.searchParams.delete("point");
    window.history.pushState(null, "", url);
    if (topicId && !pointId)
      readerTop.current?.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
  }
  useEffect(() => {
    if (current && lastTopic.current !== current.id) {
      lastTopic.current = current.id;
      readerTop.current?.focus({ preventScroll: true });
    }
  }, [current]);
  const totalPoints = (catalog.data ?? []).reduce(
    (n, g) => n + g.pointCount,
    0,
  );
  return (
    <div className="grammar-page">
      <header className="grammar-heading">
        <div>
          <h1>语法学习</h1>
          <span>HSK{level} · 新版大纲</span>
        </div>
        <LanguageControls showPinyin={false} />
      </header>
      {!selected ? (
        <>
          <div className="grammar-tools">
            <div className="grammar-search">
              <Search aria-hidden="true" />
              <Input
                aria-label="搜索语法"
                placeholder="搜索句型、用法、English / ไทย"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <Button size="sm" variant="ghost" onClick={() => setQuery("")}>
                  清除
                </Button>
              )}
            </div>
          </div>
          <nav className="grammar-categories" aria-label="语法分类">
            {["全部", ...categories].map((c) => (
              <Button
                key={c}
                size="sm"
                variant={category === c ? "default" : "outline"}
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                {c}
              </Button>
            ))}
          </nav>
          {!ready || catalog.loading ? (
            <LoadingBlock />
          ) : catalog.error ? (
            <DataError message={catalog.error} retry={catalog.retry} />
          ) : (
            <>
              <div className="grammar-catalog-caption">
                <p>
                  {catalog.data?.length ?? 0} 个大纲语法块 · {totalPoints}{" "}
                  种具体用法
                </p>
                <span>块内每项语法至少 3 个例句</span>
              </div>
              {!rows.length ? (
                <EmptyBlock
                  title="没有符合条件的语法"
                  description="换个关键词，或选择其他分类。"
                />
              ) : (
                <div className="grammar-catalog" ref={catalogGrid}>
                  {rows.map((g, i) => (
                    <article
                      className="grammar-topic"
                      key={g.id}
                      data-topic-id={g.id}
                    >
                      <button
                        className="grammar-topic-open"
                        title={displayGrammar(g.title)}
                        onClick={() => navigate(g.id)}
                      >
                        <span className="grammar-topic-number">{i + 1}</span>
                        <span className="grammar-topic-copy">
                          <span className="grammar-topic-category">
                            {g.category}
                          </span>
                          <strong>{displayGrammar(g.title)}</strong>

                          <span className="grammar-topic-count">
                            {g.pointCount} 种用法 <span>·</span>{" "}
                            {g.exampleCount} 个例句
                          </span>
                        </span>
                        <ChevronRight aria-hidden="true" />
                      </button>
                      <FavoriteButton id={g.id} level={g.level} />
                    </article>
                  ))}
                </div>
              )}
              <p className="grammar-catalog-note">
                按大纲原行整理，每个块对应大纲“语法内容”栏的一行。打开后，每项语法分别展示讲解与例句。
              </p>
            </>
          )}
        </>
      ) : (
        <>
          <div className="grammar-reader-nav">
            <Button variant="ghost" size="sm" onClick={() => navigate("")}>
              <ArrowLeft />
              语法目录
            </Button>
            <span>{current?.category ?? "正在读取"}</span>
          </div>
          {!ready || detail.loading ? (
            <LoadingBlock />
          ) : detail.error ? (
            <DataError message={detail.error} retry={detail.retry} />
          ) : !current ? (
            <EmptyBlock
              title="暂未找到这条语法"
              description="返回目录选择其他主题。"
            />
          ) : (
            <div className="grammar-reader" ref={readerTop} tabIndex={-1}>
              <header className="grammar-topic-heading">
                <div>
                  <p className="grammar-eyebrow">
                    HSK{current.level} · {current.category}
                  </p>
                  <h2>{displayGrammar(current.title)}</h2>
                </div>
                <FavoriteButton id={current.id} level={current.level} />
              </header>
              <div className="grammar-topic-actions">
                <MasteryControls id={current.id} level={current.level} />
                <span>本块学习状态</span>
              </div>
              {point ? (
                <>
                  {points.length > 1 && (
                    <div className="grammar-form-navigation">
                      <div className="grammar-form-label">
                        <BookOpen aria-hidden="true" />
                        <span>块内语法 · 点击定位</span>
                        <span>
                          {pointIndex + 1} / {points.length}
                        </span>
                      </div>
                      <div
                        className="grammar-form-tabs"
                        role="group"
                        aria-label="具体语法用法"
                      >
                        {points.map((p) => (
                          <Button
                            size="sm"
                            key={p.id}
                            variant={point.id === p.id ? "default" : "outline"}
                            aria-pressed={point.id === p.id}
                            onClick={() => navigate(current.id, p.id)}
                          >
                            {displayGrammar(p.sourceForm)}
                          </Button>
                        ))}
                      </div>
                      <div className="grammar-form-select">
                        <FilterSelect
                          label="具体用法"
                          value={point.id}
                          onChange={(id) => navigate(current.id, id)}
                          options={points.map((p, i) => ({
                            value: p.id,
                            label: `${i + 1}. ${displayGrammar(p.sourceForm)}`,
                          }))}
                        />
                      </div>
                    </div>
                  )}
                  {points.map((lesson) => (
                    <section
                      className={
                        points.length === 1
                          ? "grammar-lesson grammar-lesson-single"
                          : "grammar-lesson"
                      }
                      aria-labelledby={`grammar-form-title-${lesson.id}`}
                      key={lesson.id}
                      id={`grammar-lesson-${lesson.id}`}
                    >
                      <div
                        className={
                          points.length === 1
                            ? "sr-only"
                            : "grammar-lesson-heading"
                        }
                      >
                        <h3 id={`grammar-form-title-${lesson.id}`}>
                          {displayGrammar(lesson.title)}
                        </h3>
                        <span>{lesson.examples.length} 个例句</span>
                      </div>
                      <p className="grammar-pattern">
                        {displayGrammar(lesson.pattern)}
                      </p>
                      <div className="grammar-explanation">
                        <p className="prose">{displayGrammar(lesson.zh)}</p>
                        {document.settings.en && (
                          <p className="translation" lang="en">
                            {displayGrammar(lesson.en)}
                          </p>
                        )}
                        {document.settings.th && (
                          <p className="translation thai" lang="th">
                            {displayGrammar(lesson.th)}
                          </p>
                        )}
                      </div>
                      <div className="grammar-example-heading">
                        <h4>例句与用法</h4>
                        <span>加粗部分为本项重点</span>
                      </div>
                      <ExampleList examples={lesson.examples} />
                    </section>
                  ))}
                  {points.length > 1 && (
                    <div className="grammar-step-navigation">
                      <Button
                        variant="outline"
                        disabled={pointIndex === 0}
                        onClick={() =>
                          navigate(current.id, points[pointIndex - 1].id)
                        }
                      >
                        <ArrowLeft />
                        上一个用法
                      </Button>
                      <span>
                        {pointIndex + 1} / {points.length}
                      </span>
                      <Button
                        variant="outline"
                        disabled={pointIndex === points.length - 1}
                        onClick={() =>
                          navigate(current.id, points[pointIndex + 1].id)
                        }
                      >
                        下一个用法
                        <ArrowRight />
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <EmptyBlock
                  title="该主题的用法尚未载入"
                  description="请更新本地学习资料后重试。"
                />
              )}
              <details className="grammar-topic-extra">
                <summary>相关主题的常见错误与表达对比</summary>
                {current.commonErrors.map((e, i) => (
                  <div className="error-example" key={i}>
                    <p className="wrong">误：{displayGrammar(e.wrong)}</p>
                    <p className="correct">正：{displayGrammar(e.correct)}</p>
                    <p className="small muted">
                      {displayGrammar(e.explanation)}
                    </p>
                  </div>
                ))}
                {current.compare && (
                  <p className="prose">{displayGrammar(current.compare)}</p>
                )}
              </details>
              <div className="grammar-practice">
                <Button asChild variant="outline">
                  <Link
                    href={`/practice?knowledge=${current.originalTopicId ?? current.id}`}
                  >
                    相关语法练习
                    <ArrowRight />
                  </Link>
                </Button>
                <span>巩固相关主题的语法知识</span>
              </div>
              <KnowledgeLinks vocabularyIds={current.vocabularyIds} />
              <NoteEditor
                key={current.id}
                id={current.id}
                level={current.level}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
