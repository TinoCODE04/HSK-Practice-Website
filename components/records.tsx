"use client";
import { useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Search } from "lucide-react";
import { SavedRecord } from "./saved-record";
import { FilterSelect } from "./filter-select";
import { useStudy } from "./study-provider";
import { useCatalog } from "@/hooks/use-catalog";
import {
  MASTERY_LABELS,
  masteryCounts,
  normalizeSearch,
} from "@/lib/progress-core";
import { answerText, mistakeGroups, QUESTION_LABELS } from "@/lib/study-logic";
import type {
  CharacterEntry,
  GrammarSummary,
  IdiomSummary,
  Question,
  Vocabulary,
  VocabularySummary,
} from "@/lib/types";
import {
  DataError,
  EmptyBlock,
  FavoriteButton,
  LoadingBlock,
  NoteEditor,
  PageHeading,
  ScopeControl,
  WordText,
} from "./study-parts";

export function CollectionsPage() {
  const { document, ready, resolveMistake, updateSettings } = useStudy(),
    s = document.settings,
    params = useSearchParams(),
    router = useRouter();
  const [tab, setTab] = useState(() => {
      const requested = params.get("tab");
      return requested === "notes" || requested === "mistakes"
        ? requested
        : "favorites";
    }),
    [showResolved, setShowResolved] = useState(false),
    [type, setType] = useState("all");
  const [query, setQuery] = useState(""),
    [contentKind, setContentKind] = useState("all");
  const words = useCatalog<VocabularySummary[]>({
    type: "vocabulary",
    level: 6,
    scope: "cumulative",
  });
  const idioms = useCatalog<IdiomSummary[]>({ type: "idioms" });
  const grammar4 = useCatalog<GrammarSummary[]>({
      type: "grammar-rows",
      level: 4,
    }),
    grammar5 = useCatalog<GrammarSummary[]>({
      type: "grammar-rows",
      level: 5,
    }),
    grammar6 = useCatalog<GrammarSummary[]>({
      type: "grammar-rows",
      level: 6,
    });
  const recordedQuestionIds = Array.from(
    new Set([
      ...Object.keys(document.records).filter((id) =>
        /^q\d-|^practice-/.test(id),
      ),
      ...document.attempts.map((a) => a.questionId),
    ]),
  ).sort();
  const bank = useCatalog<Question[]>(
    { type: "questions", level: s.level, ids: recordedQuestionIds.join(",") },
    recordedQuestionIds.length > 0,
  );
  const readChars = useCatalog<CharacterEntry[]>({
      type: "characters",
      level: 6,
      scope: "cumulative",
      kind: "read",
    }),
    writeChars = useCatalog<CharacterEntry[]>({
      type: "characters",
      level: 6,
      scope: "cumulative",
      kind: "write",
    });
  const charMap = new Map(
    [...(readChars.data ?? []), ...(writeChars.data ?? [])].map((c) => [
      c.id,
      c,
    ]),
  );
  const wordMap = useMemo(
    () => new Map(words.data?.map((w) => [w.id, w])),
    [words.data],
  );
  const grammarMap = useMemo(
    () =>
      new Map(
        [
          ...(grammar4.data ?? []),
          ...(grammar5.data ?? []),
          ...(grammar6.data ?? []),
        ].map((g) => [g.id, g]),
      ),
    [grammar4.data, grammar5.data, grammar6.data],
  );
  const idiomMap = useMemo(
    () => new Map(idioms.data?.map((idiom) => [idiom.id, idiom])),
    [idioms.data],
  );
  const questionMap = new Map(bank.data?.map((q) => [q.id, q]));
  const mistakes = mistakeGroups(
    document.attempts.filter((a) => a.level === s.level),
  ).filter(
    (m) => (showResolved || !m.resolved) && (type === "all" || m.type === type),
  );
  const scopedRecords = Object.entries(document.records)
    .map(([id, record]) => {
      const word = wordMap.get(id),
        grammar = grammarMap.get(id),
        idiom = idiomMap.get(id),
        char = charMap.get(id),
        question = questionMap.get(id);
      const level = idiom
        ? 0
        : (word?.level ??
          grammar?.level ??
          char?.level ??
          question?.level ??
          (id.startsWith("c-")
            ? Number(id.split("-")[2])
            : Number(id.match(/^[qw](\d)/)?.[1])));
      const kind = idiom
        ? "idiom"
        : id.startsWith("v-")
          ? "vocabulary"
          : id.startsWith("g")
            ? "grammar"
            : id.startsWith("c-")
              ? "character"
              : id.startsWith("w")
                ? "writing"
                : "question";
      const kindLabel = {
        vocabulary: "词汇",
        grammar: "语法",
        idiom: "成语",
        character: id.startsWith("c-write") ? "汉字 · 书写" : "汉字 · 认读",
        writing: "写作",
        question: "练习",
      }[kind];
      const title =
        word?.word ??
        grammar?.title ??
        idiom?.term ??
        char?.char ??
        question?.prompt ??
        (kind === "writing" ? "写作任务" : "学习记录");
      const subtitle = word
        ? `${word.pinyin} · ${word.en}`
        : idiom
          ? `${idiom.pinyin} · ${idiom.category}`
          : char
            ? char.pinyin.join(" / ")
            : (grammar?.category ?? "");
      return {
        id,
        record,
        level,
        kind,
        kindLabel,
        title,
        subtitle,
        isWord: !!word,
      };
    })
    .filter(
      (item) =>
        item.kind === "idiom" ||
        (s.scope === "base"
          ? item.level === s.level
          : item.level >= 1 && item.level <= s.level),
    );
  const records = scopedRecords.filter(
    (item) =>
      (tab === "favorites"
        ? item.record.favorite
        : !!item.record.note.trim()) &&
      (contentKind === "all" || item.kind === contentKind) &&
      (!query.trim() ||
        normalizeSearch(
          [item.title, item.subtitle, item.record.note].join(" "),
        ).includes(normalizeSearch(query))),
  );
  const sources = [
    words,
    grammar4,
    grammar5,
    grammar6,
    idioms,
    readChars,
    writeChars,
    bank,
  ];
  const loading = !ready || sources.some((source) => source.loading);
  const error = sources.find((source) => source.error)?.error;
  function linkFor(id: string) {
    if (idiomMap.has(id)) return `/idioms?id=${encodeURIComponent(id)}`;
    if (questionMap.has(id)) return `/practice?ids=${id}`;
    return id.startsWith("v-")
      ? `/vocabulary?id=${id}`
      : id.startsWith("g")
        ? `/grammar?id=${id}`
        : id.startsWith("q")
          ? `/practice?ids=${id}`
          : id.startsWith("w")
            ? `/writing?task=${id}`
            : `/characters?id=${id}`;
  }
  async function openSaved(id: string) {
    if (idiomMap.has(id)) {
      router.push(linkFor(id));
      return;
    }
    const targetLevel =
      grammarMap.get(id)?.level ??
      charMap.get(id)?.level ??
      questionMap.get(id)?.level ??
      Number(id.match(/^w(\d)/)?.[1]);
    if (targetLevel) {
      const level = targetLevel <= 4 ? 4 : targetLevel === 5 ? 5 : 6;
      if (
        !(await updateSettings({
          level,
          scope: targetLevel < 4 ? "cumulative" : s.scope,
        }))
      )
        return;
    }
    router.push(linkFor(id));
  }
  const tabs = [
    ["favorites", "收藏"],
    ["notes", "个人笔记"],
    ["mistakes", "错题本"],
  ];
  return (
    <div className="collections-page">
      <PageHeading
        title="笔记与收藏"
        description={`HSK${s.level} · ${tab === "mistakes" ? "本级错题历史" : s.scope === "base" ? "本级内容与通用成语" : "累计范围内容与通用成语"}`}
      >
        <ScopeControl
          value={s.scope}
          onChange={(scope) => void updateSettings({ scope })}
        />
      </PageHeading>
      <div className="content-toolbar">
        <div className="segmented">
          {tabs.map(([id, title]) => (
            <Button
              key={id}
              variant={tab === id ? "default" : "ghost"}
              onClick={() => setTab(id)}
            >
              {title}
            </Button>
          ))}
        </div>
      </div>
      {tab !== "mistakes" && (
        <div className="collections-filters">
          <div className="collections-search">
            <Search aria-hidden="true" />
            <Input
              aria-label="搜索笔记与收藏"
              placeholder="搜索标题、拼音或笔记"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <FilterSelect
            label="内容"
            value={contentKind}
            onChange={setContentKind}
            options={[
              { value: "all", label: "全部内容" },
              { value: "vocabulary", label: "词汇" },
              { value: "grammar", label: "语法" },
              { value: "idiom", label: "成语" },
              { value: "character", label: "汉字" },
              { value: "question", label: "练习" },
              { value: "writing", label: "写作" },
            ]}
          />
          {!loading && !error && (
            <span className="collections-count" aria-live="polite">
              {records.length} 条记录
            </span>
          )}
        </div>
      )}
      {loading ? (
        <LoadingBlock />
      ) : error ? (
        <DataError
          message={error}
          retry={() => {
            for (const source of sources) source.retry();
          }}
        />
      ) : tab === "mistakes" ? (
        <>
          <div className="filters">
            <FilterSelect
              label="错题题型"
              value={type}
              onChange={setType}
              options={[
                { value: "all", label: "全部题型" },
                ...Array.from(
                  new Set(
                    document.attempts
                      .filter((a) => a.level === s.level && !a.correct)
                      .map((a) => a.type),
                  ),
                ).map((t) => ({ value: t, label: QUESTION_LABELS[t] ?? t })),
              ]}
            />
            <label className="check-label">
              <input
                type="checkbox"
                checked={showResolved}
                onChange={(e) => setShowResolved(e.target.checked)}
              />
              包括已理解
            </label>
            {mistakes.length > 0 && (
              <Button variant="outline" size="sm" asChild>
                <Link
                  href={`/practice?ids=${encodeURIComponent(mistakes.map((m) => m.questionId).join(","))}`}
                >
                  重练当前错题
                </Link>
              </Button>
            )}
          </div>
          {bank.error ? (
            <DataError message={bank.error} retry={bank.retry} />
          ) : bank.loading ? (
            <LoadingBlock />
          ) : !mistakes.length ? (
            <EmptyBlock
              title="当前没有错题"
              description="完成分项练习后，答错的题目会保留在这里。"
            />
          ) : (
            mistakes.map((m) => {
              const q = questionMap.get(m.questionId);
              return (
                <section className="collection-row" key={m.questionId}>
                  <div className="min-w-0 flex-1">
                    <div className="row between">
                      <h3>{q?.prompt ?? "该题暂不在当前内容版本中"}</h3>
                      <FavoriteButton id={m.questionId} level={s.level} />
                    </div>
                    <p>
                      出错 {m.errors} 次 · 最近{" "}
                      {new Date(m.lastWrong.at).toLocaleString("zh-CN")} ·{" "}
                      {m.laterCorrect ? "后来已答对" : "尚未再次答对"}
                    </p>
                    {q && (
                      <>
                        <p>
                          上次答案：{answerText(q.options, m.lastWrong.answer)}
                        </p>
                        <p>正确答案：{answerText(q.options, q.answer)}</p>
                        <p className="prose">{q.explanation}</p>
                      </>
                    )}
                    <div className="row mt-3">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/practice?ids=${m.questionId}`}>
                          重新练习
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        variant={m.resolved ? "secondary" : "ghost"}
                        onClick={() =>
                          void resolveMistake(m.questionId, !m.resolved)
                        }
                      >
                        {m.resolved ? "已理解 · 撤销" : "标记已理解"}
                      </Button>
                    </div>
                    <NoteEditor id={m.questionId} level={s.level} />
                  </div>
                </section>
              );
            })
          )}
        </>
      ) : !records.length ? (
        <EmptyBlock
          title={
            query || contentKind !== "all"
              ? "没有符合条件的记录"
              : tab === "favorites"
                ? "收藏还是空的"
                : "还没有个人笔记"
          }
          description={
            query || contentKind !== "all"
              ? "试试其他关键词，或将内容切换为“全部内容”。"
              : "可以在词汇、语法、成语或汉字详情中添加，记录会保存在当前浏览器。"
          }
        />
      ) : (
        <div className="saved-record-list">
          {records.map((item) => (
            <SavedRecord
              key={item.id}
              {...item}
              kind={item.kindLabel}
              href={linkFor(item.id)}
              onOpen={openSaved}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function StatsPage() {
  const { document, ready, updateSettings } = useStudy(),
    s = document.settings;
  const index = useCatalog<Vocabulary[]>({
    type: "vocabulary",
    level: s.level,
    scope: s.scope,
  });
  const words = index.data ?? [],
    counts = masteryCounts(words, document.records),
    ids = new Set(words.map((w) => w.id));
  const attempts = document.attempts.filter((a) =>
      s.scope === "base" ? a.level === s.level : a.level <= s.level,
    ),
    correct = attempts.filter((a) => a.correct).length;
  const records = Object.entries(document.records).filter(([id]) =>
      ids.has(id),
    ),
    mistakes = mistakeGroups(attempts),
    types = Array.from(new Set(attempts.map((a) => a.type)));
  const activities = document.activities
    .filter((a) => ids.has(a.contentId))
    .slice(-15)
    .reverse();
  return (
    <>
      <PageHeading
        title="学习统计"
        description={`HSK${s.level} · ${s.scope === "base" ? "本级" : "累计范围"} · 根据已保存记录计算`}
      >
        <ScopeControl
          value={s.scope}
          onChange={(scope) => void updateSettings({ scope })}
        />
      </PageHeading>
      {index.error ? (
        <DataError message={index.error} retry={index.retry} />
      ) : index.loading || !ready ? (
        <LoadingBlock />
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat-tile">
              <strong>{counts.mastered}</strong>
              <span>已手动标记掌握 / {words.length}词</span>
            </div>
            <div className="stat-tile">
              <strong>{attempts.length}</strong>
              <span>已保存作答次数</span>
            </div>
            <div className="stat-tile">
              <strong>
                {attempts.length
                  ? `${Math.round((correct / attempts.length) * 100)}%`
                  : "—"}
              </strong>
              <span>练习正确率</span>
            </div>
          </div>
          <h2>词汇学习状态</h2>
          <div className="table-scroll">
            <table className="coverage-table">
              <thead>
                <tr>
                  <th>状态</th>
                  <th>词汇数</th>
                  <th>比例</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(MASTERY_LABELS).map(([key, label]) => (
                  <tr key={key}>
                    <td>{label}</td>
                    <td>{counts[key as keyof typeof counts]}</td>
                    <td>
                      {words.length
                        ? Math.round(
                            (counts[key as keyof typeof counts] /
                              words.length) *
                              100,
                          )
                        : 0}
                      %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small mt-3">
            本范围收藏 {records.filter(([, r]) => r.favorite).length} 词 ·
            有笔记 {records.filter(([, r]) => r.note.trim()).length} 词
          </p>
          <section className="section-rule">
            <h2>不同题型表现</h2>
            {!types.length ? (
              <EmptyBlock
                title="还没有练习记录"
                description="从分项练习开始，成绩会按实际作答计算。"
              />
            ) : (
              <table className="coverage-table">
                <thead>
                  <tr>
                    <th>题型</th>
                    <th>作答次数</th>
                    <th>正确率</th>
                  </tr>
                </thead>
                <tbody>
                  {types.map((type) => {
                    const a = attempts.filter((a) => a.type === type);
                    return (
                      <tr key={type}>
                        <td>{QUESTION_LABELS[type] ?? type}</td>
                        <td>{a.length}</td>
                        <td>
                          {Math.round(
                            (a.filter((a) => a.correct).length / a.length) *
                              100,
                          )}
                          %
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
          <section className="section-rule">
            <h2>经常出错的知识点</h2>
            {mistakes.length ? (
              mistakes
                .sort((a, b) => b.errors - a.errors)
                .slice(0, 8)
                .map((m) => (
                  <div className="collection-row" key={m.questionId}>
                    <Link
                      className="text-link"
                      href={`/practice?ids=${m.questionId}`}
                    >
                      {QUESTION_LABELS[m.type] ?? m.type} · 查看题目
                    </Link>
                    <span className="small muted">
                      出错 {m.errors}次{m.laterCorrect ? " · 后来答对" : ""}
                    </span>
                  </div>
                ))
            ) : (
              <p className="small muted">尚无错题记录。</p>
            )}
          </section>
          <section className="section-rule">
            <h2>最近的学习标记</h2>
            {activities.length ? (
              activities.map((a) => (
                <div className="collection-row" key={a.id}>
                  <Link
                    className="text-link"
                    href={`/vocabulary?id=${a.contentId}`}
                  >
                    <WordText
                      word={words.find((w) => w.id === a.contentId)?.word ?? ""}
                    />
                  </Link>
                  <span className="small muted">
                    {new Date(a.at).toLocaleString("zh-CN")}
                  </span>
                </div>
              ))
            ) : (
              <p className="small muted">手动修改词汇状态后会显示在这里。</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
