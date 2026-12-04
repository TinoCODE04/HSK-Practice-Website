"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import { useCatalog } from "@/hooks/use-catalog";
import { normalizeSearch } from "@/lib/progress-core";
import { useStudy } from "./study-provider";
import type { CharacterEntry, Vocabulary } from "@/lib/types";
import {
  DataError,
  EmptyBlock,
  FavoriteButton,
  LoadingBlock,
  MasteryControls,
  NoteEditor,
  PageHeading,
  ScopeControl,
  SpeakButton,
  WordText,
} from "./study-parts";

function PracticeCanvas() {
  const ref = useRef<HTMLCanvasElement>(null),
    drawing = useRef(false);
  return (
    <div className="section-rule">
      <h3>自由练字</h3>
      <p className="small muted">
        可用手指、触控笔或鼠标书写；画布不评判笔顺，离开后不保留。
      </p>
      <canvas
        ref={ref}
        className="writing-canvas"
        width={600}
        height={480}
        aria-label="自由练字画布"
        onPointerDown={(e) => {
          const c = e.currentTarget,
            ctx = c.getContext("2d");
          if (!ctx) return;
          const r = c.getBoundingClientRect();
          drawing.current = true;
          c.setPointerCapture(e.pointerId);
          ctx.beginPath();
          ctx.moveTo(
            ((e.clientX - r.left) * c.width) / r.width,
            ((e.clientY - r.top) * c.height) / r.height,
          );
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const c = e.currentTarget,
            r = c.getBoundingClientRect(),
            ctx = c.getContext("2d");
          if (!ctx) return;
          ctx.strokeStyle = "#214a36";
          ctx.lineWidth = 7;
          ctx.lineCap = "round";
          ctx.lineTo(
            ((e.clientX - r.left) * c.width) / r.width,
            ((e.clientY - r.top) * c.height) / r.height,
          );
          ctx.stroke();
        }}
        onPointerUp={() => {
          drawing.current = false;
        }}
        onPointerCancel={() => {
          drawing.current = false;
        }}
      />
      <Button
        size="sm"
        variant="outline"
        onClick={() => ref.current?.getContext("2d")?.clearRect(0, 0, 600, 480)}
      >
        清除画布
      </Button>
    </div>
  );
}
export function CharactersPage() {
  const { document, updateSettings } = useStudy(),
    s = document.settings;
  const params = useSearchParams(),
    requested = params.get("id");
  const [kind, setKind] = useState<"read" | "write">("read"),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState<CharacterEntry | null>(null);
  useEffect(() => {
    if (requested?.startsWith("c-write-")) setKind("write");
    else if (requested?.startsWith("c-read-")) setKind("read");
  }, [requested]);
  const chars = useCatalog<CharacterEntry[]>({
    type: "characters",
    level: s.level,
    scope: s.scope,
    kind,
  });
  const words = useCatalog<Vocabulary[]>({
    type: "vocabulary",
    level: 6,
    scope: "cumulative",
  });
  useEffect(() => {
    if (!chars.loading && requested) {
      const c = chars.data?.find((c) => c.id === requested);
      if (c) setSelected(c);
    }
  }, [chars.data, chars.loading, requested]);
  const wordMap = useMemo(
    () => new Map(words.data?.map((w) => [w.id, w])),
    [words.data],
  );
  const rows = useMemo(
    () =>
      (chars.data ?? []).filter((c) =>
        normalizeSearch(c.char + " " + c.pinyin.join(" ")).includes(
          normalizeSearch(query),
        ),
      ),
    [chars.data, query],
  );
  useEffect(() => {
    setPage(0);
    setSelected(null);
  }, [kind, query, s.level, s.scope]);
  const pageCount = Math.max(1, Math.ceil(rows.length / 100));
  const visiblePage = Math.min(page, pageCount - 1);
  return (
    <div className="characters-page">
      <PageHeading
        title="汉字学习"
        description={`HSK${s.level} · ${s.scope === "base" ? "本级" : "累计"}${kind === "read" ? "认读字" : "书写字"}`}
      >
        <ScopeControl
          value={s.scope}
          onChange={(scope) => void updateSettings({ scope })}
        />
      </PageHeading>
      <div className="content-toolbar characters-toolbar">
        <div className="segmented">
          <Button
            variant={kind === "read" ? "default" : "ghost"}
            onClick={() => setKind("read")}
          >
            认读字
          </Button>
          <Button
            variant={kind === "write" ? "default" : "ghost"}
            onClick={() => setKind("write")}
          >
            书写字
          </Button>
        </div>
        <Input
          aria-label="搜索汉字"
          placeholder="搜索汉字或拼音"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {chars.error ? (
        <DataError message={chars.error} retry={chars.retry} />
      ) : chars.loading ? (
        <LoadingBlock />
      ) : !rows.length ? (
        <EmptyBlock />
      ) : (
        <>
          <div className="characters-grid-toolbar">
            <p className="result-summary">
              {rows.length} 字 · 认读与书写分别记录
            </p>
            <nav
              className="pagination characters-pagination"
              aria-label="汉字分页"
            >
              <Button
                variant="outline"
                size="sm"
                disabled={visiblePage === 0}
                onClick={() => setPage(Math.max(0, visiblePage - 1))}
              >
                上一页
              </Button>
              <span>
                第 {visiblePage + 1} / {pageCount} 页
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={visiblePage + 1 >= pageCount}
                onClick={() =>
                  setPage(Math.min(pageCount - 1, visiblePage + 1))
                }
              >
                下一页
              </Button>
            </nav>
          </div>
          <div className="character-grid">
            {rows.slice(visiblePage * 100, (visiblePage + 1) * 100).map((c) => (
              <button
                className="character-tile"
                title={`${c.char} · ${c.pinyin.join(" / ")}`}
                key={c.id}
                onClick={() => setSelected(c)}
              >
                <strong>{c.char}</strong>
                {s.pinyin && <small>{c.pinyin.join(" / ")}</small>}
              </button>
            ))}
          </div>
        </>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) {
            if (window.document.activeElement instanceof HTMLElement)
              window.document.activeElement.blur();
            setSelected(null);
          }
        }}
      >
        <DialogContent className="character-reader">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {selected.char} · {kind === "read" ? "认读" : "书写"}
                </DialogTitle>
                <DialogDescription>
                  HSK{selected.level} · 读音来自词典，不同语境请结合组词判断。
                </DialogDescription>
              </DialogHeader>
              <div className="character-large">{selected.char}</div>
              <div className="row center">
                <span>{selected.pinyin.join(" / ")}</span>
                <SpeakButton text={selected.char} />
                <FavoriteButton id={selected.id} level={selected.level} />
              </div>
              <MasteryControls id={selected.id} level={selected.level} />
              <h3>常见组词</h3>
              <div className="row flex-wrap">
                {selected.words.slice(0, 12).map((id) => {
                  const w = wordMap.get(id);
                  return w ? (
                    <Link
                      key={id}
                      className="text-link"
                      href={`/vocabulary?id=${id}&q=${encodeURIComponent(w.word)}`}
                      onClick={() =>
                        void updateSettings({
                          level: w.level <= 4 ? 4 : w.level === 5 ? 5 : 6,
                          scope: "cumulative",
                        })
                      }
                    >
                      <WordText word={w.word} />
                    </Link>
                  ) : null;
                })}
              </div>
              {kind === "write" && <PracticeCanvas />}
              <NoteEditor
                key={selected.id}
                id={selected.id}
                level={selected.level}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
