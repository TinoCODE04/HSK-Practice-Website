"use client";
import { Badge } from "@/components/ui/badge";
import { useStudy } from "./study-provider";
import { headword } from "@/lib/headword";
import {
  formatChineseDefinition,
  normalizeChineseTypography,
} from "@/lib/vocabulary-copy";
import type { Vocabulary } from "@/lib/types";
import { KnowledgeLinks } from "./knowledge-links";
import {
  MasteryControls,
  FavoriteButton,
  NoteEditor,
  LanguageControls,
  ExampleList,
  SpeakButton,
  WordText,
} from "./study-parts";
export function VocabularyDetail({ word: v }: { word: Vocabulary }) {
  const { document } = useStudy(),
    s = document.settings;
  const senses = formatChineseDefinition(v.zh ?? "", v.word);
  return (
    <>
      <div className="word-title">
        <h2 data-testid="word-title">
          <WordText word={v.word} />
        </h2>
        {s.pinyin && <span className="word-pinyin">{v.pinyin}</span>}
        <Badge variant="secondary">{v.pos || "词语"}</Badge>
        <Badge variant="outline">HSK{v.level}</Badge>
        <SpeakButton text={headword(v.word).text} label="朗读词汇" />
        <div className="word-title-actions">
          <FavoriteButton id={v.id} level={v.level} />
        </div>
      </div>
      <div className="definitions">
        <span className="definition-label">中文释义</span>
        <div className="definition-text definition-senses" lang="zh-Hans">
          {senses.length ? (
            senses.map((sense, index) => (
              <div className="definition-sense" key={index}>
                {sense.meaning && <p>{sense.meaning}</p>}
                {sense.examples.length > 0 && (
                  <div className="definition-examples">
                    <span className="definition-example-label">例：</span>
                    <ul>
                      {sense.examples.map((example, exampleIndex) => (
                        <li key={exampleIndex}>{example}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))
          ) : (
            <p>中文释义仍在整理，可先参考以下词义。</p>
          )}
        </div>
        {s.en && (
          <>
            <span className="definition-label">English</span>
            <p className="definition-text" lang="en">
              {v.en || "英文释义整理中"}
            </p>
          </>
        )}
        {s.th && (
          <>
            <span className="definition-label">ไทย</span>
            <p className="definition-text thai" lang="th">
              {v.th || "泰语释义整理中"}
            </p>
          </>
        )}
      </div>
      {v.collocations?.length > 0 && (
        <div className="collocations">
          <span className="muted small">常见搭配</span>
          <div className="collocation-items">
            {v.collocations.map((c) => (
              <Badge variant="outline" key={c}>
                {c}
              </Badge>
            ))}
          </div>
        </div>
      )}
      <div className="mastery-bar">
        <MasteryControls id={v.id} level={v.level} />
      </div>
      <div className="examples-heading">
        <h3>例句</h3>
        <LanguageControls />
      </div>
      <ExampleList
        examples={(v.examples ?? []).map((example) => ({
          ...example,
          zh: normalizeChineseTypography(example.zh),
        }))}
      />
      {v.examples?.length > 0 && v.examples.length < 3 && (
        <p className="small muted">
          目前收录 {v.examples.length} 个例句，其余仍在整理。
        </p>
      )}
      <KnowledgeLinks vocabularyIds={v.relatedIds} grammarIds={v.grammarIds} />
      <NoteEditor id={v.id} level={v.level} />
    </>
  );
}
