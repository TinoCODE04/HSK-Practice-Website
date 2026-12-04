"use client";
import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import type { VocabularySummary } from "@/lib/types";
import { headword } from "@/lib/headword";
import { FavoriteButton, WordText } from "./study-parts";

export type VocabularyGridHandle = { focusWord: (id: string) => void };
export const VocabularyGrid = forwardRef<
  VocabularyGridHandle,
  {
    words: VocabularySummary[];
    pinyin: boolean;
    onChoose: (id: string) => void;
    layoutKey: string;
  }
>(function VocabularyGrid({ words, pinyin, onChoose, layoutKey }, ref) {
  const container = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ columns: 8, height: 72, margin: 0 });
  useLayoutEffect(() => {
    const node = container.current;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      const mobile = window.innerWidth <= 600;
      const next = {
        columns:
          rect.width >= 1040
            ? 8
            : Math.max(
                1,
                Math.min(8, Math.floor(rect.width / (mobile ? 155 : 170))),
              ),
        height: mobile ? 68 : 72,
        margin: rect.top + window.scrollY,
      };
      setLayout((old) =>
        old.columns === next.columns &&
        old.height === next.height &&
        Math.abs(old.margin - next.margin) < 1
          ? old
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [layoutKey]);
  const virtual = useWindowVirtualizer({
    count: Math.ceil(words.length / layout.columns),
    estimateSize: () => layout.height,
    overscan: 4,
    scrollMargin: layout.margin,
  });
  useLayoutEffect(() => {
    virtual.measure();
  }, [layout.columns, layout.height, virtual]);
  function focusAt(index: number) {
    const word = words[index];
    if (!word) return;
    const find = () =>
      container.current?.querySelector<HTMLButtonElement>(
        `[data-word-id="${word.id}"]`,
      );
    const button = find();
    const top =
      window.document.querySelector(".vocab-controls")?.getBoundingClientRect()
        .bottom ?? 0;
    const box = button?.getBoundingClientRect();
    if (button && box && box.top >= top && box.bottom <= window.innerHeight) {
      button.focus({ preventScroll: true });
      return;
    }
    virtual.scrollToIndex(Math.floor(index / layout.columns), {
      align: "center",
    });
    let attempts = 0;
    const focus = () => {
      const button = find();
      if (button) button.focus({ preventScroll: true });
      else if (attempts++ < 12) requestAnimationFrame(focus);
    };
    requestAnimationFrame(focus);
  }
  useImperativeHandle(ref, () => ({
    focusWord(id) {
      focusAt(words.findIndex((w) => w.id === id));
    },
  }));
  return (
    <div
      ref={container}
      className="vocab-grid"
      role="list"
      aria-label="词汇列表"
      data-total={words.length}
    >
      <div
        style={{
          height: virtual.getTotalSize(),
          position: "relative",
          width: "100%",
        }}
      >
        {virtual.getVirtualItems().map((row) => (
          <div
            role="presentation"
            key={row.key}
            ref={virtual.measureElement}
            data-index={row.index}
            className="vocab-grid-row"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              minHeight: layout.height,
              transform: `translateY(${row.start - layout.margin}px)`,
              gridTemplateColumns: `repeat(${layout.columns}, minmax(0,1fr))`,
            }}
          >
            {words
              .slice(
                row.index * layout.columns,
                (row.index + 1) * layout.columns,
              )
              .map((word, column) => {
                const index = row.index * layout.columns + column;
                const displayWord = headword(word.word).text;
                return (
                  <div
                    key={word.id}
                    role="listitem"
                    aria-posinset={index + 1}
                    aria-setsize={words.length}
                    className="vocab-cell"
                    data-testid="word-cell"
                    onClick={(event) => {
                      if (!(event.target as HTMLElement).closest("button"))
                        onChoose(word.id);
                    }}
                  >
                    <div className="vocab-cell-content">
                      <div className="vocab-cell-heading">
                        <span className="vocab-cell-number" aria-hidden="true">
                          {index + 1}
                        </span>
                        <button
                          className="vocab-cell-main"
                          data-word-id={word.id}
                          aria-label={`学习 ${displayWord}`}
                          onClick={() => onChoose(word.id)}
                          onKeyDown={(event) => {
                            const delta =
                              event.key === "ArrowRight"
                                ? 1
                                : event.key === "ArrowLeft"
                                  ? -1
                                  : event.key === "ArrowDown"
                                    ? layout.columns
                                    : event.key === "ArrowUp"
                                      ? -layout.columns
                                      : 0;
                            if (delta) {
                              event.preventDefault();
                              focusAt(
                                Math.max(
                                  0,
                                  Math.min(words.length - 1, index + delta),
                                ),
                              );
                            }
                          }}
                        >
                          <strong
                            className={
                              displayWord.length > 5 ? "long-word" : undefined
                            }
                          >
                            <WordText word={word.word} />
                          </strong>
                        </button>
                      </div>
                      {pinyin && (
                        <span className="vocab-cell-pinyin">{word.pinyin}</span>
                      )}
                    </div>
                    <div className="vocab-cell-favorite">
                      <FavoriteButton id={word.id} level={word.level} />
                    </div>
                  </div>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
});
