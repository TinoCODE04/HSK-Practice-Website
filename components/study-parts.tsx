"use client";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import {
  Volume2,
  Star,
  Check,
  LoaderCircle,
  NotebookPen,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import { useStudy } from "./study-provider";
import { headword } from "@/lib/headword";
import { MASTERY_LABELS } from "@/lib/progress-core";
import type { Example, Mastery, Scope } from "@/lib/types";
import {
  readNoteDraft,
  readNoteBase,
  writeNoteDraft,
  acknowledgeNoteDraft,
} from "@/lib/note-drafts";

export function WordText({ word }: { word: string }) {
  return <>{headword(word).text}</>;
}
export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}
export function LoadingBlock() {
  return (
    <div className="loading-block" aria-label="正在读取学习内容">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}
export function DataError({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <Alert variant="destructive">
      <AlertTitle>暂时无法读取</AlertTitle>
      <AlertDescription>
        <p>{message}</p>
        {retry && (
          <Button variant="outline" size="sm" onClick={retry}>
            重试
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
export function EmptyBlock({
  title = "没有找到内容",
  description = "试试其他关键词或筛选条件。",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <BookOpen />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
export function ScopeControl({
  value,
  onChange,
}: {
  value: Scope;
  onChange: (scope: Scope) => void;
}) {
  return (
    <div className="segmented" aria-label="词汇范围">
      <Button
        size="sm"
        variant={value === "base" ? "default" : "ghost"}
        aria-pressed={value === "base"}
        onClick={() => onChange("base")}
      >
        本级
      </Button>
      <Button
        size="sm"
        variant={value === "cumulative" ? "default" : "ghost"}
        aria-pressed={value === "cumulative"}
        onClick={() => onChange("cumulative")}
      >
        累计
      </Button>
    </div>
  );
}
export function MasteryControls({ id, level }: { id: string; level?: number }) {
  const { document, ready, updateRecord } = useStudy();
  const status = ready ? (document.records[id]?.mastery ?? "learning") : null;
  return (
    <div className="mastery-controls" role="group" aria-label="学习状态">
      {(Object.keys(MASTERY_LABELS) as Mastery[]).map((s) => (
        <Button
          key={s}
          size="sm"
          variant={status === s ? "default" : "outline"}
          disabled={!ready}
          aria-pressed={status === s}
          onClick={() => void updateRecord(id, { mastery: s }, level)}
        >
          {status === s && <Check data-icon="inline-start" />}
          {MASTERY_LABELS[s]}
        </Button>
      ))}
    </div>
  );
}
export function FavoriteButton({ id, level }: { id: string; level?: number }) {
  const { document, ready, updateRecord } = useStudy();
  const active = document.records[id]?.favorite ?? false;
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={active ? "取消收藏" : "收藏"}
      aria-pressed={active}
      disabled={!ready}
      title={active ? "取消收藏" : "收藏"}
      onClick={() => void updateRecord(id, { favorite: !active }, level)}
    >
      <Star className={active ? "is-favorite" : ""} />
    </Button>
  );
}
export type NoteEditorHandle = { flush: () => Promise<boolean> };
export function NoteEditor({
  id,
  level,
  compact = false,
  editorRef,
}: {
  id: string;
  level?: number;
  compact?: boolean;
  editorRef?: Ref<NoteEditorHandle>;
}) {
  const { document, ready, updateRecord, userId, registerEditor } = useStudy();
  const noteKey = `${userId}:${id}`;
  const note = document.records[id]?.note ?? "";
  const [text, setText] = useState(() => readNoteDraft(noteKey) ?? note),
    [saved, setSaved] = useState(false);
  const previous = useRef({ id, note });
  const baseNote = useRef(readNoteBase(noteKey) ?? note);
  const latestText = useRef(text);
  latestText.current = text;
  useEffect(() => {
    const old = previous.current;
    if (id !== old.id) baseNote.current = readNoteBase(noteKey) ?? note;
    else if (latestText.current === old.note) baseNote.current = note;
    setText((current) =>
      id !== old.id
        ? (readNoteDraft(noteKey) ?? note)
        : current === old.note
          ? note
          : current,
    );
    previous.current = { id, note };
    setSaved(false);
  }, [id, note, editorRef]);
  async function save() {
    const snapshot = latestText.current;
    const ok = await updateRecord(
      id,
      { note: snapshot },
      level,
      baseNote.current,
    );
    const unchanged = latestText.current === snapshot;
    if (ok) acknowledgeNoteDraft(noteKey, snapshot);
    if (ok) baseNote.current = snapshot;
    setSaved(ok && unchanged);
    return ok && unchanged;
  }
  useImperativeHandle(editorRef, () => ({
    flush: async () => ready && (latestText.current === note || (await save())),
  }));
  const flushRef = useRef(async () => true);
  flushRef.current = async () =>
    ready && (latestText.current === note || (await save()));
  useEffect(() => registerEditor(() => flushRef.current()), [registerEditor]);
  return (
    <section
      className={compact ? "note-editor note-editor-compact" : "note-editor"}
    >
      {!compact && (
        <h3>
          <NotebookPen />
          个人笔记
        </h3>
      )}
      <Textarea
        aria-label="个人笔记"
        wrap="soft"
        rows={compact ? 3 : 4}
        placeholder="写下你的理解、常用搭配或学习心得……"
        value={text}
        onChange={(e) => {
          if (latestText.current === note) baseNote.current = note;
          setText(e.target.value);
          writeNoteDraft(noteKey, e.target.value, note);
          setSaved(false);
        }}
        onBlur={() => {
          if (ready && text !== note) void save();
        }}
        disabled={!ready}
        maxLength={50000}
      />
      <div className="note-actions">
        <span className="muted" role="status">
          {!ready
            ? "正在恢复记录"
            : saved || text === note
              ? "已保存到当前账号"
              : "尚未保存"}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={!ready || text === note}
          onClick={() => void save()}
        >
          保存笔记
        </Button>
      </div>
    </section>
  );
}
export function SpeakButton({
  text,
  label = "朗读",
}: {
  text: string;
  label?: string;
}) {
  const [supported, setSupported] = useState(false),
    [speaking, setSpeaking] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const check = () =>
      setSupported(
        speechSynthesis.getVoices().some((v) => /^zh/i.test(v.lang)),
      );
    check();
    speechSynthesis.addEventListener("voiceschanged", check);
    return () => {
      speechSynthesis.removeEventListener("voiceschanged", check);
      speechSynthesis.cancel();
    };
  }, []);
  function play() {
    if (!supported) {
      setMessage("当前浏览器不支持语音朗读。");
      return;
    }
    if (speaking) {
      speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const voices = speechSynthesis.getVoices(),
      voice =
        voices.find((v) => /^zh(-|_)(CN|SG|Hans)/i.test(v.lang)) ??
        voices.find((v) => /^zh/i.test(v.lang));
    if (voices.length && !voice) {
      setMessage("此设备尚未安装中文语音。");
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN";
    u.rate = 0.86;
    if (voice) u.voice = voice;
    u.onend = () => setSpeaking(false);
    u.onerror = () => {
      setSpeaking(false);
      setMessage("中文语音暂时不可用。");
    };
    setSpeaking(true);
    setMessage("");
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
  return (
    <span className="speech">
      <Button
        variant="outline"
        size="icon"
        title={supported ? label : "此浏览器未提供语音朗读"}
        aria-label={speaking ? "停止朗读" : label}
        onClick={play}
        disabled={!supported}
      >
        <Volume2 />
      </Button>
      {message && (
        <span className="small muted" role="status">
          {message}
        </span>
      )}
    </span>
  );
}
export function LanguageControls({
  showPinyin = true,
}: { showPinyin?: boolean } = {}) {
  const { document, ready, updateSettings } = useStudy();
  const s = document.settings;
  return (
    <div className="language-controls" aria-label="显示语言">
      {(["pinyin", "en", "th"] as const)
        .filter((key) => showPinyin || key !== "pinyin")
        .map((key) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={s[key]}
              disabled={!ready}
              onChange={(e) => void updateSettings({ [key]: e.target.checked })}
            />
            {key === "pinyin" ? "拼音" : key === "en" ? "English" : "ไทย"}
          </label>
        ))}
    </div>
  );
}
export function ExampleList({ examples }: { examples: Example[] }) {
  const { document } = useStudy();
  return (
    <div className="examples">
      {examples.length ? (
        examples.map((e, i) => (
          <div className="example" key={`${i}-${e.zh}`}>
            <span className="example-number">{i + 1}</span>
            <div className="example-body">
              <div className="example-chinese">
                <span>
                  <FocusedSentence text={e.zh} focus={e.focus} />
                </span>
                <SpeakButton text={e.zh} label={`朗读例句${i + 1}`} />
              </div>
              {document.settings.en && e.en && (
                <p className="translation" lang="en">
                  {e.en}
                </p>
              )}
              {document.settings.th && e.th && (
                <p className="translation thai" lang="th">
                  {e.th}
                </p>
              )}
            </div>
          </div>
        ))
      ) : (
        <p className="muted content-gap">
          这条内容的例句仍在整理，暂不提供占位例句。
        </p>
      )}
    </div>
  );
}
function FocusedSentence({ text, focus }: { text: string; focus?: string[] }) {
  if (!focus?.length) return <>{text}</>;
  const terms = [...new Set(focus)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const escaped = terms.map((term) =>
    term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  if (!escaped.length) return <>{text}</>;
  return (
    <>
      {text.split(new RegExp(`(${escaped.join("|")})`, "g")).map((part, i) =>
        terms.includes(part) ? (
          <mark className="grammar-focus" key={i}>
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}
