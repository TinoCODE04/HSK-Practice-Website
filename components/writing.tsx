"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "./ui/alert-dialog";
import { useStudy } from "./study-provider";
import { useCatalog } from "@/hooks/use-catalog";
import { characterCount } from "@/lib/progress-core";
import type { Draft, Exam, WritingTask } from "@/lib/types";
import {
  DataError,
  FavoriteButton,
  LoadingBlock,
  NoteEditor,
  PageHeading,
} from "./study-parts";

export function WritingPage() {
  const { document, ready, unsavedDraft } = useStudy(),
    level = document.settings.level,
    params = useSearchParams();
  const exam = useCatalog<Exam>({ type: "exam", level });
  const [selected, setSelected] = useState(""),
    [historyKey, setHistoryKey] = useState("");
  useEffect(() => {
    setSelected(params.get("task") ?? "");
    setHistoryKey("");
  }, [level, params]);
  const task =
    exam.data?.writingTasks.find((t) => t.id === selected) ??
    exam.data?.writingTasks[0];
  const histories = Object.entries(document.drafts)
    .filter(([id, d]) => id.includes(":") && d.level === level)
    .sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt));
  return (
    <>
      <PageHeading
        title="写作训练"
        description={`HSK${level} · 写作、计时、自查；草稿自动保存到当前账号`}
      />
      {exam.error ? (
        <DataError message={exam.error} retry={exam.retry} />
      ) : exam.loading || !ready || !task ? (
        <LoadingBlock />
      ) : (
        <div className="writing-layout">
          <aside>
            <div className="writing-tasks">
              {exam.data?.writingTasks.map((t) => (
                <button
                  className={`writing-task ${task.id === t.id ? "active" : ""}`}
                  key={t.id}
                  onClick={() => {
                    setSelected(t.id);
                    setHistoryKey("");
                  }}
                >
                  <strong>{t.title}</strong>
                  <span>
                    {t.minChars ? `不少于 ${t.minChars} 字` : "看图用词造句"} ·{" "}
                    {document.drafts[t.id]?.text ? "已有草稿" : "开始写作"}
                  </span>
                </button>
              ))}
            </div>
            <section className="section-rule">
              <h3>历史作文</h3>
              {histories.length ? (
                histories.map(([id, d]) => (
                  <button
                    key={id}
                    className="writing-task w-full mt-2"
                    onClick={() => {
                      setSelected(d.taskId);
                      setHistoryKey(id);
                    }}
                  >
                    <strong>
                      {exam.data?.writingTasks.find((t) => t.id === d.taskId)
                        ?.title ?? "写作存档"}
                    </strong>
                    <span>
                      {new Date(d.updatedAt).toLocaleString("zh-CN")} ·{" "}
                      {characterCount(d.text)}字
                    </span>
                  </button>
                ))
              ) : (
                <p className="small muted">
                  写作后可以“保存一个版本”，保留多篇作文。
                </p>
              )}
            </section>
          </aside>
          <WritingEditor
            key={`${task.id}-${historyKey}`}
            task={task}
            level={level}
            draftKey={historyKey || task.id}
            initial={
              unsavedDraft(historyKey || task.id)?.draft ??
              document.drafts[historyKey || task.id]
            }
            pendingBase={unsavedDraft(historyKey || task.id)?.base}
          />
        </div>
      )}
    </>
  );
}
function WritingEditor({
  task,
  level,
  draftKey,
  initial,
  pendingBase,
}: {
  task: WritingTask;
  level: number;
  draftKey: string;
  initial?: Draft;
  pendingBase?: string;
}) {
  const { saveDraft, registerEditor } = useStudy();
  const [text, setText] = useState(initial?.text ?? ""),
    [elapsed, setElapsed] = useState(initial?.elapsed ?? 0),
    [running, setRunning] = useState(false),
    [status, setStatus] = useState(
      pendingBase !== undefined
        ? "已恢复尚未同步的草稿，请保存"
        : initial
          ? "已恢复上次草稿"
          : "尚未开始写作",
    ),
    [checked, setChecked] = useState<Record<number, boolean>>({});
  const latest = useRef({ text, elapsed }),
    baseText = useRef(pendingBase ?? initial?.text ?? ""),
    dirty = useRef(pendingBase !== undefined),
    saveRef = useRef(saveDraft);
  saveRef.current = saveDraft;
  latest.current = { text, elapsed };
  async function persist() {
    if (!dirty.current) return true;
    const snapshot = { ...latest.current };
    setStatus("正在保存…");
    const ok = await saveRef.current(
      draftKey,
      {
        ...snapshot,
        taskId: task.id,
        level,
        updatedAt: new Date().toISOString(),
      },
      baseText.current,
    );
    if (ok) {
      baseText.current = snapshot.text;
      if (
        latest.current.text === snapshot.text &&
        latest.current.elapsed === snapshot.elapsed
      )
        dirty.current = false;
      setStatus("已自动保存");
    } else setStatus("保存失败，请点击重试");
    return ok;
  }
  const persistRef = useRef(persist);
  persistRef.current = persist;
  useEffect(
    () =>
      registerEditor(async () => {
        setRunning(false);
        return (await persistRef.current()) && !dirty.current;
      }),
    [registerEditor],
  );
  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(() => void persistRef.current(), 700);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      dirty.current = true;
      setElapsed((n) => n + 1);
    }, 1000);
    const s = setInterval(() => void persistRef.current(), 10000);
    return () => {
      clearInterval(t);
      clearInterval(s);
    };
  }, [running]);
  useEffect(
    () => () => {
      if (dirty.current) {
        const snapshot = latest.current;
        void saveRef.current(
          draftKey,
          {
            ...snapshot,
            taskId: task.id,
            level,
            updatedAt: new Date().toISOString(),
          },
          baseText.current,
        );
      }
    },
    [draftKey, task.id, level],
  );
  useEffect(() => {
    const f = () => {
      if (window.document.visibilityState === "hidden")
        void persistRef.current();
    };
    window.document.addEventListener("visibilitychange", f);
    return () => window.document.removeEventListener("visibilitychange", f);
  }, []);
  const chars = characterCount(text);
  async function saveCopy() {
    if (!(await persist())) return;
    const ok = await saveDraft(`${task.id}:${crypto.randomUUID()}`, {
      text,
      elapsed,
      taskId: task.id,
      level,
      updatedAt: new Date().toISOString(),
    });
    if (ok) setStatus("已保存为历史作文");
  }
  return (
    <section>
      <div className="writing-prompt">
        <div className="row between">
          <h2>{task.title}</h2>
          <FavoriteButton id={task.id} level={level} />
        </div>
        <p>{task.prompt}</p>
        {task.image && (
          <img
            src={task.image}
            alt={
              level === 5
                ? "按顺序排列的四幅叙事图片，请据图作文"
                : "写作题目配图"
            }
          />
        )}
      </div>
      <div className="writing-meta">
        <span>
          {chars} 字{task.minChars ? ` / 最低 ${task.minChars} 字` : ""} ·
          不计空格和标点
        </span>
        <div className="row">
          <span className="timer-display">
            {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRunning((r) => !r)}
          >
            {running ? "暂停计时" : "开始计时"}
          </Button>
        </div>
      </div>
      <Textarea
        className="writing-editor"
        aria-label="作文正文"
        placeholder="从这里开始写作。先回应题目，再组织细节与结构。"
        value={text}
        maxLength={200000}
        onChange={(e) => {
          dirty.current = true;
          setText(e.target.value);
          setStatus("正在编辑…");
        }}
        onBlur={() => void persist()}
      />
      <div className="writing-meta">
        <span role="status">{status}</span>
        <div className="row">
          <Button variant="outline" size="sm" onClick={() => void persist()}>
            保存草稿 / 重试
          </Button>
          <Button
            size="sm"
            disabled={!text.trim()}
            onClick={() => void saveCopy()}
          >
            保存一个版本
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm">
                清空正文
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>清空当前草稿？</AlertDialogTitle>
                <AlertDialogDescription>
                  仅清空正在编辑的这一篇。需要保留时，请先保存一个版本。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setText("");
                    dirty.current = true;
                    latest.current = { text: "", elapsed };
                    void persistRef.current();
                  }}
                >
                  确认清空
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      <div className="writing-hints">
        <h3>结构提示</h3>
        <ol className="plain-list">
          {task.outline.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
        <h3 className="mt-5">交稿前自查</h3>
        <div className="checklist">
          {task.checklist.map((t, i) => (
            <label key={t}>
              <input
                type="checkbox"
                checked={checked[i] ?? false}
                onChange={(e) =>
                  setChecked((c) => ({ ...c, [i]: e.target.checked }))
                }
              />
              <span>{t}</span>
            </label>
          ))}
        </div>
        <p className="small muted mt-4">字数和勾选用于自查，不代表官方评分。</p>
      </div>
      <NoteEditor id={task.id} level={level} />
    </section>
  );
}
