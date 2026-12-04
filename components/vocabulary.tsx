"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useStudy } from "./study-provider";
import { useCatalog } from "@/hooks/use-catalog";
import {
  preloadVocabulary,
  useVocabularyReader,
} from "@/hooks/use-vocabulary-reader";
import { EMPTY_RECORD, MASTERY_LABELS } from "@/lib/progress-core";
import {
  vocabularyArrowDirection,
  vocabularyNeighbours,
} from "@/lib/vocabulary-navigation";
import { pinyinInitial } from "@/lib/pinyin";
import type { VocabularySummary } from "@/lib/types";
import { FilterSelect } from "./filter-select";
import { VocabularyGrid, type VocabularyGridHandle } from "./vocabulary-grid";
import { VocabularyDetail } from "./vocabulary-detail";
import {
  ScopeControl,
  LoadingBlock,
  DataError,
  EmptyBlock,
} from "./study-parts";

const PINYIN_LETTERS = ["all", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

export function VocabularyPage() {
  const { document, ready, updateSettings, saveSession } = useStudy(),
    s = document.settings;
  const params = useSearchParams();
  const requested = params.get("id");
  const [query, setQuery] = useState(params.get("q") ?? ""),
    [debounced, setDebounced] = useState(query);
  const [status, setStatus] = useState(
    params.get("status") && Object.hasOwn(MASTERY_LABELS, params.get("status")!)
      ? params.get("status")!
      : "all",
  );
  const [pos, setPos] = useState("all"),
    [topic, setTopic] = useState("all");
  const [letter, setLetter] = useState("all");
  const [favorites, setFavorites] = useState(params.get("favorites") === "1"),
    [notes, setNotes] = useState(false);
  const [showFilters, setShowFilters] = useState(
    params.has("status") || params.has("favorites"),
  );
  const [selected, setSelected] = useState(requested ?? "");
  const [direction, setDirection] = useState<"previous" | "next" | "none">(
    "none",
  );
  const grid = useRef<VocabularyGridHandle>(null),
    reader = useRef<HTMLDivElement>(null),
    lastSelected = useRef("");
  const filterKey = [
    debounced,
    letter,
    status,
    pos,
    topic,
    favorites,
    notes,
    s.level,
    s.scope,
  ].join("|");
  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(timeout);
  }, [query]);
  useEffect(() => {
    setSelected(requested ?? "");
  }, [requested]);
  const index = useCatalog<VocabularySummary[]>({
    type: "vocabulary",
    level: s.level,
    scope: s.scope,
    q: debounced,
  });
  const detail = useVocabularyReader(selected);
  const filtered = useMemo(
    () =>
      (index.data ?? []).filter((v) => {
        const r = document.records[v.id] ?? EMPTY_RECORD;
        return (
          (letter === "all" || pinyinInitial(v.pinyin) === letter) &&
          (status === "all" || r.mastery === status) &&
          (pos === "all" || v.pos.includes(pos)) &&
          (topic === "all" || (v.topic || "未分类") === topic) &&
          (!favorites || r.favorite) &&
          (!notes || r.note.trim())
        );
      }),
    [
      index.data,
      document.records,
      letter,
      status,
      pos,
      topic,
      favorites,
      notes,
    ],
  );
  const topics = useMemo(
    () =>
      Array.from(
        new Set((index.data ?? []).map((v) => v.topic || "未分类")),
      ).sort(),
    [index.data],
  );
  const selectedNumber =
    detail.data?.sourceNumber ??
    index.data?.find((v) => v.id === selected)?.sourceNumber;
  const displayedId = detail.data?.id ?? selected;
  const navigation = vocabularyNeighbours(
    filtered,
    displayedId,
    selectedNumber,
  );
  useEffect(() => {
    if (detail.data?.id === selected && !detail.loading)
      preloadVocabulary([navigation.previousId, navigation.nextId]);
  }, [
    selected,
    detail.data?.id,
    detail.loading,
    navigation.previousId,
    navigation.nextId,
  ]);
  const filterCount =
    Number(status !== "all") +
    Number(pos !== "all") +
    Number(topic !== "all") +
    Number(favorites) +
    Number(notes);
  const saved = document.sessions[`vocab-${s.level}`]?.ids[0];
  function replaceWord(id: string) {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("id", id);
    else url.searchParams.delete("id");
    if (query.trim()) url.searchParams.set("q", query.trim());
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  function choose(id: string) {
    const panel = reader.current?.parentElement;
    if (panel?.contains(window.document.activeElement)) {
      // Keep focus on the stable dialog while its content changes or a boundary
      // button becomes disabled. Blur also commits a dirty NoteEditor first.
      panel.focus({ preventScroll: true });
    }
    const targetNumber = index.data?.find((v) => v.id === id)?.sourceNumber;
    setDirection(
      selected && detail.data && targetNumber !== undefined
        ? targetNumber < detail.data.sourceNumber
          ? "previous"
          : "next"
        : "none",
    );
    lastSelected.current = id;
    setSelected(id);
    replaceWord(id);
    if (ready)
      void saveSession(`vocab-${s.level}`, {
        ids: [id],
        index: 0,
        mode: "vocabulary",
        updatedAt: new Date().toISOString(),
        level: s.level,
      });
  }
  function close() {
    // Escape can unmount a focused note without a native blur event.
    // Commit the existing NoteEditor blur handler before closing the reader.
    if (window.document.activeElement instanceof HTMLElement)
      window.document.activeElement.blur();
    lastSelected.current =
      navigation.index >= 0
        ? displayedId
        : (navigation.nextId ?? navigation.previousId ?? "");
    setSelected("");
    replaceWord("");
  }
  function resetFilters() {
    setStatus("all");
    setPos("all");
    setTopic("all");
    setFavorites(false);
    setNotes(false);
  }
  useLayoutEffect(() => {
    reader.current?.scrollTo({ top: 0 });
  }, [detail.data?.id]);
  const previousFilter = useRef(filterKey);
  useEffect(() => {
    if (previousFilter.current !== filterKey) {
      window.scrollTo({ top: 0 });
      previousFilter.current = filterKey;
    }
  }, [filterKey]);
  return (
    <div className="vocabulary-page">
      <header className="vocab-heading">
        <div className="vocab-heading-title">
          <h1>词汇学习</h1>
          <p className="vocab-eyebrow">
            HSK{s.level} · {s.scope === "base" ? "本级词汇" : "累计词汇"}
          </p>
        </div>
        <div className="vocab-heading-actions">
          {saved && (
            <Button
              className="vocab-continue"
              aria-label="继续上次学习"
              variant="ghost"
              size="sm"
              onClick={() => choose(saved)}
            >
              <span className="vocab-continue-full">继续上次学习</span>
              <span className="vocab-continue-short">继续</span>
              <ChevronRight data-icon="inline-end" />
            </Button>
          )}
          <ScopeControl
            value={s.scope}
            onChange={(scope) => void updateSettings({ scope })}
          />
        </div>
      </header>
      <div className="vocab-controls">
        <div className="vocab-search-row">
          <div className="vocab-search">
            <Search aria-hidden="true" />
            <Input
              aria-label="搜索本级词汇"
              placeholder="搜索词汇、拼音…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="清除词汇搜索"
                onClick={() => setQuery("")}
              >
                <X />
              </Button>
            )}
          </div>
          <div
            className="vocab-alphabet"
            role="group"
            aria-label="拼音首字母"
            onKeyDown={(event) => {
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              )
                return;
              const buttons = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>(
                  "button",
                ),
              );
              const current = buttons.indexOf(
                event.target as HTMLButtonElement,
              );
              if (current < 0) return;
              event.preventDefault();
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? buttons.length - 1
                    : (current +
                        (event.key === "ArrowRight" ? 1 : -1) +
                        buttons.length) %
                      buttons.length;
              buttons[next]?.focus();
            }}
          >
            {PINYIN_LETTERS.map((initial) => (
              <Button
                key={initial}
                className="vocab-letter"
                size="sm"
                variant={letter === initial ? "default" : "outline"}
                aria-label={initial === "all" ? "全部词汇" : `拼音 ${initial}`}
                aria-pressed={letter === initial}
                data-letter={initial}
                onClick={(event) => {
                  setLetter(initial);
                  event.currentTarget.scrollIntoView({
                    block: "nearest",
                    inline: "nearest",
                  });
                }}
              >
                {initial === "all" ? "全部" : initial}
              </Button>
            ))}
          </div>
          <Button
            className="vocab-filter-toggle"
            variant={showFilters || filterCount ? "secondary" : "outline"}
            size="sm"
            aria-expanded={showFilters}
            aria-controls="vocab-filters"
            onClick={() => setShowFilters(!showFilters)}
          >
            <SlidersHorizontal data-icon="inline-start" />
            筛选{filterCount ? ` (${filterCount})` : ""}
          </Button>
        </div>
        {showFilters && (
          <div className="filters vocab-filters" id="vocab-filters">
            <FilterSelect
              label="学习状态"
              value={status}
              onChange={setStatus}
              options={[
                { value: "all", label: "全部状态" },
                ...Object.entries(MASTERY_LABELS).map(([value, label]) => ({
                  value,
                  label,
                })),
              ]}
            />
            <FilterSelect
              label="词性"
              value={pos}
              onChange={setPos}
              options={[
                { value: "all", label: "全部词性" },
                ...[
                  "名",
                  "动",
                  "形",
                  "副",
                  "量",
                  "代",
                  "介",
                  "连",
                  "助",
                  "叹",
                ].map((p) => ({ value: p, label: p + "词" })),
              ]}
            />
            <FilterSelect
              label="主题"
              value={topic}
              onChange={setTopic}
              options={[
                { value: "all", label: "全部主题" },
                ...topics.map((value) => ({ value, label: value })),
              ]}
            />
            <label className="check-label">
              <Checkbox
                checked={favorites}
                onCheckedChange={(v) => setFavorites(v === true)}
              />
              只看收藏
            </label>
            <label className="check-label">
              <Checkbox
                checked={notes}
                onCheckedChange={(v) => setNotes(v === true)}
              />
              有笔记
            </label>
            {filterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                清除筛选
              </Button>
            )}
          </div>
        )}
        <div className="vocab-list-caption">
          <p className="result-summary" aria-live="polite">
            {index.loading || !ready
              ? "正在读取词汇…"
              : `${index.data?.length ?? 0} 个词条 · 筛选后 ${filtered.length} 个`}
          </p>
          <span>连续浏览 · 点开词汇学习</span>
        </div>
      </div>
      {index.error ? (
        <DataError message={index.error} retry={index.retry} />
      ) : index.loading || !ready ? (
        <LoadingBlock />
      ) : !filtered.length ? (
        <EmptyBlock
          title="当前范围没有符合条件的词汇"
          description="可以选择“全部”清除首字母限制，或调整关键词、学习状态和收藏等筛选。"
        />
      ) : (
        <>
          <VocabularyGrid
            ref={grid}
            words={filtered}
            pinyin={s.pinyin}
            onChoose={choose}
            layoutKey={filterKey + showFilters}
          />
          <p className="vocab-list-end">
            已到末尾 · 共 {filtered.length} 个词条
          </p>
        </>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent
          className="vocabulary-reader"
          showCloseButton={false}
          onKeyDown={(event) => {
            if (!ready || index.loading || detail.loading) return;
            const editing =
              event.target instanceof Element &&
              !!event.target.closest(
                'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="combobox"], [role="listbox"], [role="slider"], [role="spinbutton"], [role="radio"], [role="menu"], [role="tablist"]',
              );
            const direction = vocabularyArrowDirection(
              event.nativeEvent,
              editing,
            );
            if (!direction || event.defaultPrevented) return;
            event.preventDefault();
            const id =
              direction < 0 ? navigation.previousId : navigation.nextId;
            if (id) choose(id);
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (grid.current && lastSelected.current)
              grid.current.focusWord(lastSelected.current);
            else
              window.document
                .querySelector<HTMLInputElement>(".vocab-search input")
                ?.focus();
          }}
        >
          <DialogTitle className="sr-only">词汇学习详情</DialogTitle>
          <DialogDescription className="sr-only">
            查看词义、例句，记录掌握状态和笔记。可按左方向键查看上一词，右方向键查看下一词；输入笔记时不会切换。
          </DialogDescription>
          <div className="vocab-reader-toolbar">
            <Button
              variant="ghost"
              size="sm"
              aria-label="上一个词"
              aria-keyshortcuts="ArrowLeft"
              title="上一词（←）"
              disabled={!navigation.previousId || detail.loading}
              onClick={() => choose(navigation.previousId!)}
            >
              <ChevronLeft data-icon="inline-start" />
              <span>上一词</span>
            </Button>
            <span className="vocab-reader-position">
              {detail.loading && (
                <LoaderCircle
                  className="vocab-reader-busy"
                  role="status"
                  aria-label="正在切换词汇"
                />
              )}
              {navigation.index >= 0
                ? `${navigation.index + 1} / ${filtered.length}`
                : `HSK${detail.data?.level ?? s.level}`}
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label="下一个词"
              aria-keyshortcuts="ArrowRight"
              title="下一词（→）"
              disabled={!navigation.nextId || detail.loading}
              onClick={() => choose(navigation.nextId!)}
            >
              <span>下一词</span>
              <ChevronRight data-icon="inline-end" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="关闭词条"
              onClick={close}
            >
              <X />
            </Button>
          </div>
          <div
            className="vocab-reader-scroll"
            ref={reader}
            aria-busy={detail.loading}
          >
            {detail.error ? (
              <DataError message={detail.error} retry={detail.retry} />
            ) : !detail.data ? (
              <LoadingBlock />
            ) : (
              <div
                className="vocab-reader-content"
                key={detail.data.id}
                data-word-id={detail.data.id}
                data-direction={
                  detail.data.id === selected ? direction : "none"
                }
                inert={detail.loading}
              >
                <VocabularyDetail word={detail.data} />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
