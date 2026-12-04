"use client";
import { useSearchParams, useRouter } from "next/navigation";
import { useCatalog } from "@/hooks/use-catalog";
import { useStudy } from "./study-provider";
import { WordText } from "./study-parts";
import {
  DataError,
  EmptyBlock,
  LoadingBlock,
  PageHeading,
} from "./study-parts";
type SearchResults = {
  vocabulary: {
    id: string;
    level: number;
    word: string;
    pinyin: string;
    en: string;
    th: string;
  }[];
  grammar: { id: string; level: number; title: string; pattern: string }[];
};
export function SearchPage() {
  const params = useSearchParams(),
    router = useRouter(),
    query = params.get("q") ?? "",
    { updateSettings } = useStudy();
  const results = useCatalog<SearchResults>({ type: "search", q: query });
  async function open(
    id: string,
    level: number,
    kind: "vocabulary" | "grammar",
  ) {
    const next = level <= 4 ? 4 : level === 5 ? 5 : 6;
    if (
      await updateSettings({
        level: next,
        scope: level < 4 ? "cumulative" : "base",
      })
    )
      router.push(`/${kind}?id=${id}`);
  }
  return (
    <>
      <PageHeading
        title="全站搜索"
        description={
          query
            ? `“${query}” · 检索一至六级词汇与四至六级语法`
            : "在页面顶部输入汉字、拼音、英文或泰语关键词"
        }
      />
      {!query ? (
        <EmptyBlock
          title="想查什么？"
          description="可以输入“承担”、chengdan、responsibility 或泰语词义。"
        />
      ) : results.error ? (
        <DataError message={results.error} retry={results.retry} />
      ) : results.loading ? (
        <LoadingBlock />
      ) : !results.data?.vocabulary.length && !results.data?.grammar.length ? (
        <EmptyBlock />
      ) : (
        <>
          <section className="search-section">
            <h2>
              词汇 · {results.data?.vocabulary.length}
              {results.data?.vocabulary.length === 80 ? "+" : ""}
            </h2>
            {results.data?.vocabulary.map((w) => (
              <button
                key={w.id}
                className="search-result w-full text-left"
                onClick={() => void open(w.id, w.level, "vocabulary")}
              >
                <strong>
                  <WordText word={w.word} />
                </strong>{" "}
                <span className="pinyin">{w.pinyin}</span>{" "}
                <span className="source-label">HSK{w.level}</span>
                <p>{w.en}</p>
              </button>
            ))}
          </section>
          <section className="search-section">
            <h2>语法 · {results.data?.grammar.length}</h2>
            {results.data?.grammar.map((g) => (
              <button
                key={g.id}
                className="search-result w-full text-left"
                onClick={() => void open(g.id, g.level, "grammar")}
              >
                <strong>{g.title}</strong>{" "}
                <span className="source-label">HSK{g.level}</span>
                <p>{g.pattern}</p>
              </button>
            ))}
          </section>
        </>
      )}
    </>
  );
}
