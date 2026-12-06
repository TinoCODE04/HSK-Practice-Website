"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Pencil, ChevronUp, Trash2 } from "lucide-react";
import { Button } from "./ui/button";
import { FavoriteButton, NoteEditor, WordText } from "./study-parts";
import type { LocalRecord } from "@/lib/types";
import { useStudy } from "./study-provider";

export function SavedRecord({
  id,
  title,
  subtitle,
  kind,
  level,
  isWord,
  record,
  href,
  onOpen,
}: {
  id: string;
  title: string;
  subtitle: string;
  kind: string;
  level: number;
  isWord: boolean;
  record: LocalRecord;
  href: string;
  onOpen: (id: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false),
    [mounted, setMounted] = useState(false),
    [clearing, setClearing] = useState(false);
  const { ready, updateRecord } = useStudy();
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editing) editor.current?.querySelector("textarea")?.focus();
  }, [editing]);
  async function clearNote() {
    if (clearing || !ready) return;
    setClearing(true);
    // The shared save queue puts this after any textarea blur-save. Clear only
    // the note, then discard an opened editor so its draft cannot restore it.
    const ok = await updateRecord(id, { note: "" }, level);
    if (ok) {
      setEditing(false);
      setMounted(false);
    }
    setClearing(false);
  }
  return (
    <section className="collection-row saved-record" data-record-id={id}>
      <div className="saved-record-heading">
        <div className="saved-record-identity">
          <p className="saved-record-meta">
            {kind} · {level === 0 ? "通用" : `HSK${level}`}
          </p>
          <Link
            href={href}
            className="text-link saved-record-title"
            onClick={(event) => {
              event.preventDefault();
              void onOpen(id);
            }}
          >
            <h3>{isWord ? <WordText word={title} /> : title}</h3>
          </Link>
          {subtitle && <p className="saved-record-subtitle">{subtitle}</p>}
        </div>
        <FavoriteButton id={id} level={level} />
      </div>
      {!editing && (
        <p
          className={
            record.note
              ? "saved-record-preview"
              : "saved-record-preview saved-record-no-note"
          }
        >
          {record.note || "还没有笔记"}
        </p>
      )}
      <div className="saved-record-actions">
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={editing}
          aria-controls={`saved-note-${id}`}
          disabled={clearing}
          onClick={() => {
            setMounted(true);
            setEditing(!editing);
          }}
        >
          {editing ? <ChevronUp /> : <Pencil />}
          {editing ? "收起编辑" : record.note ? "编辑笔记" : "添加笔记"}
        </Button>
        {(record.note || editing) && (
          <Button
            className="cancel-note"
            variant="ghost"
            size="sm"
            aria-label="取消笔记"
            disabled={!ready || clearing}
            onClick={() => void clearNote()}
          >
            <Trash2 />
            {clearing ? "取消中…" : "取消笔记"}
          </Button>
        )}
      </div>
      {/* Keep an opened editor mounted when collapsed, preserving unsaved text
          if IndexedDB reports a write failure. */}
      {mounted && (
        <div
          ref={editor}
          id={`saved-note-${id}`}
          hidden={!editing}
          inert={clearing}
          className="saved-record-editor"
        >
          <NoteEditor id={id} level={level} compact />
        </div>
      )}
    </section>
  );
}
