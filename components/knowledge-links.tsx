"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCatalog } from "@/hooks/use-catalog";
import { useStudy } from "./study-provider";
import { WordText } from "./study-parts";
type WordLink = { id: string; word: string; pinyin: string; level: number };
type GrammarLink = { id: string; title: string; level: number };
export function KnowledgeLinks({
  vocabularyIds = [],
  grammarIds = [],
}: {
  vocabularyIds?: string[];
  grammarIds?: string[];
}) {
  const { document, updateSettings } = useStudy(),
    s = document.settings,
    router = useRouter();
  const ids = [...vocabularyIds, ...grammarIds];
  const data = useCatalog<{ vocabulary: WordLink[]; grammar: GrammarLink[] }>(
    { type: "related", ids: ids.join(",") },
    ids.length > 0,
  );
  async function open(
    id: string,
    level: number,
    kind: "grammar" | "vocabulary",
  ) {
    const targetLevel =
      kind === "grammar"
        ? level === 4
          ? 4
          : level === 5
            ? 5
            : 6
        : (Math.max(s.level, level) as 4 | 5 | 6);
    if (
      await updateSettings({
        level: targetLevel,
        scope:
          kind === "vocabulary" && level < targetLevel ? "cumulative" : s.scope,
      })
    )
      router.push(`/${kind}?id=${id}`);
  }
  if (!ids.length) return null;
  return (
    <section className="section-rule">
      {data.data?.vocabulary.length ? (
        <>
          <h3>相关词汇</h3>
          <div className="row flex-wrap mt-3">
            {data.data.vocabulary.map((w) => (
              <Link
                className="text-link"
                key={w.id}
                href={`/vocabulary?id=${w.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  void open(w.id, w.level, "vocabulary");
                }}
              >
                <WordText word={w.word} />{" "}
                <span className="small pinyin">{w.pinyin}</span>
              </Link>
            ))}
          </div>
        </>
      ) : null}
      {data.data?.grammar.length ? (
        <>
          <h3 className="mt-3">句型与语法</h3>
          <div className="row flex-wrap mt-3">
            {data.data.grammar.map((g) => (
              <Link
                className="text-link"
                key={g.id}
                href={`/grammar?id=${g.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  void open(g.id, g.level, "grammar");
                }}
              >
                {g.title}
              </Link>
            ))}
          </div>
        </>
      ) : null}
      {data.error && (
        <p className="small muted">
          相关知识点暂时无法读取。
          <button className="text-link" onClick={data.retry}>
            重试
          </button>
        </p>
      )}
    </section>
  );
}
