"use client";
import { useRef, useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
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
import { AccountSettings } from "./account-settings";
import { useCatalog } from "@/hooks/use-catalog";
import { validateBackup } from "@/lib/progress-core";
import { loadAccountProgress } from "@/lib/cloud-progress";
import {
  exportLearningTime,
  importLearningTime,
  clearLearningTime,
} from "@/lib/study-time-client";
import { validateLearningTimeBackup } from "@/lib/study-time-validation";
import type { LearningTimeBackup } from "@/lib/study-time-types";
import type { CatalogSummary, ProgressDocument } from "@/lib/types";
import {
  DataError,
  LanguageControls,
  LoadingBlock,
  PageHeading,
  ScopeControl,
} from "./study-parts";

function ConfirmAction({
  label,
  title,
  description,
  onConfirm,
  disabled,
}: {
  label: string;
  title: string;
  description: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>确认操作</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
export function SettingsPage() {
  const {
      userId,
      document,
      ready,
      updateSettings,
      importDocument,
      reset,
      flushEditors,
    } = useStudy(),
    s = document.settings;
  const [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [incoming, setIncoming] = useState<ProgressDocument | null>(null),
    [incomingTime, setIncomingTime] = useState<LearningTimeBackup | null>(null),
    [busy, setBusy] = useState(false);
  const progressImported = useRef<"merge" | "replace" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null),
    summary = useCatalog<CatalogSummary>({ type: "summary" });
  async function download() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      if (!(await flushEditors()))
        throw new Error(
          "还有内容未保存。请保存成功后再导出，避免漏掉刚才的修改。",
        );
      const [fresh, learningTime] = await Promise.all([
        loadAccountProgress(userId),
        exportLearningTime(userId),
      ]);
      const data = {
          ...fresh.document,
          learningTime,
          exportedAt: new Date().toISOString(),
        },
        url = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json;charset=utf-8",
          }),
        );
      const a = window.document.createElement("a");
      a.href = url;
      a.download = `hsk-progress-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("个人记录已导出，请将文件保存在安全的位置。");
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "导出失败，请重试。");
    } finally {
      setBusy(false);
    }
  }
  async function readFile(file?: File) {
    setIncoming(null);
    setIncomingTime(null);
    progressImported.current = null;
    setError("");
    setMessage("");
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setError("文件超过50MB，请检查是否选中了个人记录备份。");
      return;
    }
    try {
      const raw = JSON.parse(await file.text());
      if (!raw || typeof raw !== "object" || Array.isArray(raw))
        throw new Error("备份文件格式不正确。");
      const { learningTime, ...progress } = raw;
      const parsed = validateBackup(progress);
      const parsedTime =
        learningTime === undefined
          ? null
          : validateLearningTimeBackup(learningTime);
      setIncomingTime(parsedTime);
      setIncoming(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : "备份文件无法读取。");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  async function doImport(mode: "merge" | "replace") {
    if (!incoming) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (
        !(await flushEditors({
          skipStudyTime: mode === "replace" && incomingTime !== null,
        }))
      )
        throw new Error("还有内容未保存，请先保存成功后再导入。");
      if (progressImported.current !== mode) {
        if (!(await importDocument(incoming, mode)))
          throw new Error("学习记录尚未导入，请检查连接后重试。");
        progressImported.current = mode;
      }
      if (incomingTime) {
        try {
          await importLearningTime(userId, incomingTime, mode);
        } catch (e) {
          throw new Error(
            `学习标记和笔记已导入，但学习时长尚未导入。${e instanceof Error ? e.message : "请重试。"} 保留此页面可重试导入时长。`,
          );
        }
      }
      setIncoming(null);
      setIncomingTime(null);
      progressImported.current = null;
      setMessage(
        mode === "merge"
          ? "记录已合并；原有的非空笔记和草稿得到保留。"
          : "已恢复所选备份。",
      );
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "导入失败，请重试。");
    } finally {
      setBusy(false);
    }
  }
  async function resetAll() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!(await flushEditors({ skipStudyTime: true })))
        throw new Error("还有内容未保存。请先保存或导出备份后再重置。");
      if (!(await reset()))
        throw new Error("个人记录尚未重置，请检查连接后重试。");
      try {
        await clearLearningTime(userId);
      } catch {
        throw new Error(
          "其他个人记录已重置，但学习时长未能删除。请检查网络后再次重置。",
        );
      }
      setMessage("当前账号的个人记录与学习时长已重置。");
    } catch (e) {
      setError(e instanceof Error ? e.message : "重置失败，请重试。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        title="设置与数据备份"
        description="学习记录随账号保存；可在不同设备登录继续学习，也可以导出备份。"
      />
      {!ready ? (
        <LoadingBlock />
      ) : (
        <>
          <AccountSettings />
          <section className="settings-section">
            <h2>学习偏好</h2>
            <div className="setting-row">
              <label>默认学习范围</label>
              <ScopeControl
                value={s.scope}
                onChange={(scope) => void updateSettings({ scope })}
              />
            </div>
            <div className="setting-row">
              <label>辅助语言与拼音</label>
              <LanguageControls />
            </div>
            <div className="setting-row">
              <label htmlFor="daily-goal">
                每日自定目标
                <small>0表示不设置。仅用于当天记录展示，不生成复习计划。</small>
              </label>
              <Input
                className="max-w-24"
                id="daily-goal"
                type="number"
                min={0}
                max={500}
                value={s.dailyGoal}
                onChange={(e) =>
                  void updateSettings({
                    dailyGoal: Math.min(
                      500,
                      Math.max(0, Number(e.target.value) || 0),
                    ),
                  })
                }
              />
            </div>
          </section>
          <section className="settings-section">
            <h2>个人记录备份</h2>
            <p>
              掌握状态、收藏、笔记、错题、作答、作文和学习时长保存在当前账号。
              换设备登录同一账号即可读取；网络断开时请保留当前页面，待保存成功后再退出。导出文件包含私人学习内容，请妥善保管。
            </p>
            <div className="row flex-wrap">
              <Button disabled={busy} onClick={() => void download()}>
                {busy ? "正在处理…" : "导出个人记录"}
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
              >
                选择备份文件
              </Button>
              <input
                hidden
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                aria-label="导入学习备份"
                onChange={(e) => void readFile(e.target.files?.[0])}
              />
            </div>
            {error && (
              <p className="danger-text mt-4" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="mt-4" role="status">
                {message}
              </p>
            )}
            {incoming && (
              <div className="import-preview mt-4">
                <h3>导入预览</h3>
                <p>
                  备份时间：
                  {incoming.exportedAt
                    ? new Date(incoming.exportedAt).toLocaleString("zh-CN")
                    : "未注明"}
                  <br />
                  学习标记 {Object.keys(incoming.records).length} 条 · 作答{" "}
                  {incoming.attempts.length} 次 · 草稿{" "}
                  {Object.keys(incoming.drafts).length} 篇 · 练习组{" "}
                  {Object.keys(incoming.practiceSessions ?? {}).length} 组
                  {incomingTime && (
                    <> · 学习时段 {incomingTime.intervals.length} 条</>
                  )}
                </p>
                {!incomingTime && (
                  <p className="small muted">
                    此备份不含学习时长；导入时保留当前账号已有的时长记录。
                  </p>
                )}
                {incoming.catalogVersion !== document.catalogVersion && (
                  <p>内容版本与当前不同；所有记录按稳定词目和题目编号保留。</p>
                )}
                <div className="row flex-wrap">
                  <Button
                    disabled={
                      busy ||
                      (progressImported.current !== null &&
                        progressImported.current !== "merge")
                    }
                    onClick={() => void doImport("merge")}
                  >
                    合并并保留已有内容
                  </Button>
                  <ConfirmAction
                    label="用备份替换全部记录"
                    disabled={
                      busy ||
                      (progressImported.current !== null &&
                        progressImported.current !== "replace")
                    }
                    title="替换当前账号的学习记录？"
                    description="当前记录将被所选备份替换。建议先导出当前记录。"
                    onConfirm={() => void doImport("replace")}
                  />
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setIncoming(null);
                      setIncomingTime(null);
                      progressImported.current = null;
                    }}
                  >
                    取消导入
                  </Button>
                </div>
              </div>
            )}
          </section>
          <section className="settings-section">
            <h2>内容范围与版本</h2>
            <p>
              词目范围完整；下表分别统计释义与至少三个中英泰例句的实际数量。部分释义和译文来自开放词典、语料和本地机器翻译，仍待语言核对，不能视为全部完成。
            </p>
            {summary.error ? (
              <DataError message={summary.error} retry={summary.retry} />
            ) : summary.loading ? (
              <LoadingBlock />
            ) : (
              <>
                <div className="table-scroll">
                  <table className="coverage-table">
                    <thead>
                      <tr>
                        <th>等级</th>
                        <th>本级词目</th>
                        <th>中文释义</th>
                        <th>英文</th>
                        <th>泰语</th>
                        <th>≥3中英泰例句</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.data?.vocabulary.map((v) => (
                        <tr key={v.level}>
                          <td>HSK{v.level}</td>
                          <td>{v.count}</td>
                          <td>{v.zh}</td>
                          <td>{v.en}</td>
                          <td>{v.th}</td>
                          <td>{v.withExamples}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="small muted mt-3">
                  语法主题：
                  {summary.data?.grammar
                    .map((g) => `HSK${g.level} ${g.count}项`)
                    .join("；")}
                  。练习题：
                  {summary.data?.questions
                    .map((q) => `HSK${q.level} ${q.count}题`)
                    .join("；")}
                  。
                </p>
              </>
            )}
          </section>
          <section className="settings-section">
            <h2>来源说明</h2>
            <p>
              词目、认读字、书写字和语法范围依据所提供的新版大纲。英文词表辅助核对四至六级释义。笔试结构依据44页官方结构与样题，口语单独核对对应级别官方样题。
            </p>
            <ul className="plain-list text-sm">
              <li>
                <a
                  className="text-link"
                  href="https://www.chinesetest.cn/hsk?lang=cn"
                  target="_blank"
                  rel="noreferrer"
                >
                  中文考试服务网 · HSK
                </a>
              </li>
              <li>
                <a
                  className="text-link"
                  href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict"
                  target="_blank"
                  rel="noreferrer"
                >
                  CC-CEDICT / MDBG
                </a>{" "}
                · CC BY-SA 4.0
              </li>
              <li>
                <a
                  className="text-link"
                  href="https://kaikki.org/dictionary/Chinese/index.html"
                  target="_blank"
                  rel="noreferrer"
                >
                  Wiktionary / Kaikki
                </a>{" "}
                · CC BY-SA / GFDL
              </li>
              <li>
                <a
                  className="text-link"
                  href="https://tatoeba.org/en/downloads"
                  target="_blank"
                  rel="noreferrer"
                >
                  Tatoeba 例句与译文
                </a>{" "}
                · CC BY 2.0 FR，各句保留作者和编号
              </li>
              <li>
                机器翻译草稿：本地 Argos /
                OPUS-MT，待校对。例句来源可在词条中查看；完整内容账目随项目提供。
              </li>
            </ul>
          </section>
          <section className="settings-section">
            <h2 className="danger-text">重置个人记录</h2>
            <p>只重置当前账号的学习记录，公共学习内容继续可用。</p>
            <ConfirmAction
              label="重置个人记录"
              title="删除当前账号的全部学习记录？"
              description="掌握标记、笔记、收藏、错题、所有作文和学习时长都会删除。此操作不能撤销，请先导出备份。"
              disabled={busy}
              onConfirm={() => void resetAll()}
            />
          </section>
        </>
      )}
    </>
  );
}
