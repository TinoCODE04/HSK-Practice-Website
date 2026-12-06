"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Search, X, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCatalog } from "@/hooks/use-catalog";
import { useStudy } from "./study-provider";
import {
  DataError,
  EmptyBlock,
  FavoriteButton,
  LoadingBlock,
  MasteryControls,
  LanguageControls,
  NoteEditor,
  SpeakButton,
  type NoteEditorHandle,
} from "./study-parts";
import {
  filterIdioms,
  idiomNeighbors,
  type IdiomFilter,
} from "@/lib/idiom-learning";
import type { Idiom, IdiomSummary } from "@/lib/types";

const categories = [
  "全部",
  "生活与场景",
  "学习与做事",
  "沟通与合作",
  "情绪与态度",
  "判断与变化",
];
const filters: { value: IdiomFilter; label: string }[] = [
  { value: "all", label: "全部状态" },
  { value: "learning", label: "学习中" },
  { value: "mastered", label: "已掌握" },
  { value: "favorites", label: "已收藏" },
  { value: "notes", label: "有笔记" },
];

function useIdiomReader(id: string) {
  const cache = useRef(new Map<string, Idiom>());
  const [result, setResult] = useState<{
    data: Idiom | null;
    error: string;
    missing?: boolean;
  }>({ data: null, error: "" });
  const [nonce, setNonce] = useState(0);
  function remember(row: Idiom) {
    cache.current.delete(row.id);
    cache.current.set(row.id, row);
    if (cache.current.size > 24)
      cache.current.delete(cache.current.keys().next().value!);
  }
  useEffect(() => {
    if (!id) {
      setResult({ data: null, error: "" });
      return;
    }
    const existing = cache.current.get(id);
    if (existing) {
      setResult({ data: existing, error: "" });
      return;
    }
    const abort = new AbortController();
    setResult((old) => ({ ...old, error: "", missing: false }));
    fetch(`/api/catalog?type=idiom&id=${encodeURIComponent(id)}`, {
      signal: abort.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error ?? "暂时无法读取成语，请重试。");
        return body.data as Idiom | null;
      })
      .then((data) => {
        if (abort.signal.aborted) return;
        if (data) remember(data);
        setResult({ data, error: "", missing: !data });
      })
      .catch((error) => {
        if (!abort.signal.aborted)
          setResult((old) => ({ ...old, error: error.message }));
      });
    return () => abort.abort();
  }, [id, nonce]);
  async function prefetch(ids: string[], signal: AbortSignal) {
    await Promise.all(
      ids
        .filter((key) => !cache.current.has(key))
        .map(async (key) => {
          try {
            const response = await fetch(
              `/api/catalog?type=idiom&id=${encodeURIComponent(key)}`,
              { signal },
            );
            if (!response.ok) return;
            const body = await response.json();
            if (body.data && !signal.aborted) remember(body.data);
          } catch {
            /* Neighbor prefetch is optional; opening always retries. */
          }
        }),
    );
  }
  return {
    ...result,
    loading: !!id && result.data?.id !== id && !result.error && !result.missing,
    retry: () => setNonce((n) => n + 1),
    prefetch,
  };
}

export function IdiomsPage() {
  const params = useSearchParams(),
    id = params.get("id") ?? "";
  const { document: progress, ready } = useStudy();
  const [query, setQuery] = useState(""),
    [debounced, setDebounced] = useState(""),
    [category, setCategory] = useState("全部"),
    [filter, setFilter] = useState<IdiomFilter>("all");
  const index = useCatalog<IdiomSummary[]>({ type: "idioms" });
  const search = useCatalog<IdiomSummary[]>(
    { type: "idioms", q: debounced },
    !!debounced,
  );
  const directory = debounced ? search : index;
  const reader = useIdiomReader(id);
  const current = reader.data;
  const note = useRef<NoteEditorHandle>(null),
    readerBody = useRef<HTMLDivElement>(null),
    grid = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false),
    [leaveError, setLeaveError] = useState("");
  const openedButton = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 180);
    return () => clearTimeout(timer);
  }, [query]);
  const rows = useMemo(
    () =>
      filterIdioms(directory.data ?? [], progress.records, category, filter),
    [directory.data, progress.records, category, filter],
  );
  const neighbors = idiomNeighbors(
    rows,
    id,
    current?.order ?? index.data?.find((row) => row.id === id)?.order,
  );
  const mastered = (index.data ?? []).filter(
    (row) => progress.records[row.id]?.mastery === "mastered",
  ).length;
  const neighborKey = [neighbors.previous?.id, neighbors.next?.id]
    .filter(Boolean)
    .join(",");
  useEffect(() => {
    if (!current || !neighborKey) return;
    const abort = new AbortController();
    void reader.prefetch(neighborKey.split(","), abort.signal);
    return () => abort.abort();
    // Cache ownership is stable; only the selected row and neighbors trigger reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, neighborKey]);
  useEffect(() => {
    if (current) readerBody.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [current?.id]);
  async function navigate(nextId: string) {
    if (leaving) return;
    setLeaving(true);
    setLeaveError("");
    try {
      if (note.current && !(await note.current.flush())) {
        setLeaveError("笔记尚未保存，请重试后再离开。");
        return;
      }
      const url = new URL(window.location.href);
      if (nextId) url.searchParams.set("id", nextId);
      else url.searchParams.delete("id");
      window.history.replaceState(null, "", url);
    } finally {
      setLeaving(false);
    }
  }
  function open(rowId: string, button: HTMLElement) {
    openedButton.current = button;
    void navigate(rowId);
  }
  const disabled = leaving || reader.loading || !!reader.error;
  return (
    <div className="idioms-page">
      <header className="idioms-heading">
        <div>
          <h1>成语</h1>
          <span>常用表达 · 统一学习，不分等级</span>
        </div>
        <div className="idioms-heading-actions">
          <LanguageControls showPinyin={false} />
          <p>
            {ready && index.data
              ? `已掌握 ${mastered} / ${index.data.length}`
              : "正在恢复学习记录"}
          </p>
        </div>
      </header>
      <div className="idioms-toolbar">
        <div className="idioms-search">
          <Search aria-hidden="true" />
          <Input
            aria-label="搜索成语"
            placeholder="搜索成语、拼音或含义"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <Button
              size="icon"
              variant="ghost"
              aria-label="清除成语搜索"
              onClick={() => setQuery("")}
            >
              <X />
            </Button>
          )}
        </div>
        <label className="idioms-state">
          <span className="sr-only">成语学习筛选</span>
          <select
            aria-label="成语学习筛选"
            value={filter}
            onChange={(event) => setFilter(event.target.value as IdiomFilter)}
          >
            {filters.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <nav className="idioms-categories" aria-label="成语主题">
        {categories.map((item) => (
          <Button
            key={item}
            size="sm"
            variant={category === item ? "default" : "outline"}
            aria-pressed={category === item}
            onClick={() => setCategory(item)}
          >
            {item}
          </Button>
        ))}
      </nav>
      <div className="idioms-caption">
        <span>
          {directory.loading
            ? "正在查找成语…"
            : `${index.data?.length ?? 0} 条表达 · 当前 ${rows.length} 条`}
        </span>
        <span>每条 3 个场景例句</span>
      </div>
      {!ready || directory.loading ? (
        <LoadingBlock />
      ) : directory.error ? (
        <DataError message={directory.error} retry={directory.retry} />
      ) : !rows.length ? (
        <EmptyBlock
          title={
            filter === "favorites"
              ? "还没有收藏成语"
              : filter === "notes"
                ? "还没有成语笔记"
                : "没有符合条件的成语"
          }
          description="换个关键词或主题，也可以清除筛选。"
        />
      ) : (
        <div className="idioms-grid" ref={grid} tabIndex={-1}>
          {rows.map((row, i) => (
            <article key={row.id} className="idiom-card" data-idiom-id={row.id}>
              <button
                className="idiom-card-open"
                onClick={(event) => open(row.id, event.currentTarget)}
                aria-label={`学习成语：${row.term}`}
              >
                <span className="idiom-number">{i + 1}</span>
                <span className="idiom-card-copy">
                  <strong>{row.term}</strong>
                  <span className="idiom-pinyin">{row.pinyin}</span>
                  <span className="idiom-card-definition">
                    {row.definition}
                  </span>
                </span>
              </button>
              <FavoriteButton id={row.id} level={0} />
            </article>
          ))}
        </div>
      )}
      <details className="idioms-about">
        <summary>
          <BookOpen aria-hidden="true" />
          收录说明
        </summary>
        <p>
          结合你提供的词表、公开学习资料和可核对的官方样卷选材，补充生活、学习、工作中的常用表达。成语与少量惯用语、谚语一起学习，类型在详情中说明。
        </p>
        <p>
          解释和场景例句为本站原创。公开旧版样卷中的出现包含干扰选项，不等于新版考纲等级或考试频率；本模块不标注“历年高频”。
        </p>
        <p>拼音采用词典本调，连读时“一、不”等可能变调。</p>
      </details>
      <Dialog
        open={!!id}
        onOpenChange={(open) => {
          if (!open) void navigate("");
        }}
      >
        <DialogContent
          className="idiom-dialog"
          showCloseButton={false}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const target = openedButton.current;
            if (target?.isConnected) target.focus({ preventScroll: true });
            else grid.current?.focus({ preventScroll: true });
          }}
          onKeyDown={(event) => {
            const target = event.target as HTMLElement;
            if (
              disabled ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey ||
              event.shiftKey ||
              event.repeat ||
              event.nativeEvent.isComposing ||
              target.closest(
                "input,textarea,select,[contenteditable='true'],[role='textbox']",
              )
            )
              return;
            const next =
              event.key === "ArrowLeft"
                ? neighbors.previous
                : event.key === "ArrowRight"
                  ? neighbors.next
                  : undefined;
            if (next) {
              event.preventDefault();
              void navigate(next.id);
            }
          }}
        >
          <DialogTitle className="sr-only">
            {current?.term ?? "成语学习"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            成语解释、用法和三个场景例句。可用左右方向键切换，编辑笔记时不会切换。
          </DialogDescription>
          <div className="idiom-reader-nav">
            <Button
              size="sm"
              variant="ghost"
              disabled={disabled || !neighbors.previous}
              onClick={() => void navigate(neighbors.previous!.id)}
            >
              <ArrowLeft />
              上一条
            </Button>
            <span>
              {neighbors.index >= 0
                ? `${neighbors.index + 1} / ${rows.length}`
                : "当前条目不在筛选结果中"}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={disabled || !neighbors.next}
              onClick={() => void navigate(neighbors.next!.id)}
            >
              下一条
              <ArrowRight />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="关闭成语详情"
              disabled={leaving}
              onClick={() => void navigate("")}
            >
              <X />
            </Button>
          </div>
          <div
            className="idiom-reader-scroll"
            ref={readerBody}
            aria-busy={reader.loading}
          >
            {leaveError && (
              <p className="idiom-save-error" role="alert">
                {leaveError}
              </p>
            )}
            {reader.error ? (
              <DataError message={reader.error} retry={reader.retry} />
            ) : reader.missing ? (
              <EmptyBlock
                title="没有找到这条成语"
                description="关闭详情后重新选择。"
              />
            ) : !current ? (
              <LoadingBlock />
            ) : (
              <div
                className={
                  reader.loading ? "idiom-lesson is-loading" : "idiom-lesson"
                }
                inert={reader.loading || leaving}
              >
                <header className="idiom-reader-heading">
                  <div>
                    <h2>{current.term}</h2>
                    <span>{current.pinyin}</span>
                    <SpeakButton text={current.term} label="朗读成语" />
                  </div>
                  <FavoriteButton id={current.id} level={0} />
                </header>
                <div className="idiom-tags">
                  <span>{current.expressionType}</span>
                  <span>{current.category}</span>
                  <span>{current.tone}</span>
                </div>
                <p className="idiom-definition">{current.definition}</p>
                <div className="idiom-definition-translations">
                  {progress.settings.en && (
                    <p className="translation" lang="en">
                      {current.definitionEn}
                    </p>
                  )}
                  {progress.settings.th && (
                    <p className="translation thai" lang="th">
                      {current.definitionTh}
                    </p>
                  )}
                </div>
                <p className="idiom-usage">
                  <strong>怎么用</strong>
                  {current.usage}
                </p>
                <div className="idiom-collocations">
                  <span>常用搭配</span>
                  {current.collocations.map((word) => (
                    <span key={word}>{word}</span>
                  ))}
                </div>
                <div className="idiom-study-state">
                  <MasteryControls id={current.id} level={0} />
                  <span>← / → 切换成语</span>
                </div>
                <section className="idiom-examples">
                  <div className="idiom-example-heading">
                    <h3>场景例句</h3>
                    <LanguageControls showPinyin={false} />
                  </div>
                  {current.examples.map((example, i) => (
                    <article key={example.text}>
                      <span className="idiom-example-number">{i + 1}</span>
                      <div>
                        <span className="idiom-scene">{example.scene}</span>
                        <p>
                          {example.text.split(current.term).map((part, n) => (
                            <span key={n}>
                              {n > 0 && <strong>{current.term}</strong>}
                              {part}
                            </span>
                          ))}
                        </p>
                        {progress.settings.en && (
                          <p className="translation" lang="en">
                            {example.en}
                          </p>
                        )}
                        {progress.settings.th && (
                          <p className="translation thai" lang="th">
                            {example.th}
                          </p>
                        )}
                        <p className="idiom-example-explanation">
                          {example.explanation}
                        </p>
                      </div>
                      <SpeakButton
                        text={example.text}
                        label={`朗读例句${i + 1}`}
                      />
                    </article>
                  ))}
                </section>
                <aside className="idiom-caution">
                  <strong>使用提醒</strong>
                  <p>{current.caution}</p>
                  {current.aliases.length > 0 && (
                    <p>也写作：{current.aliases.join("、")}</p>
                  )}
                </aside>
                <NoteEditor
                  key={current.id}
                  id={current.id}
                  level={0}
                  editorRef={note}
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
