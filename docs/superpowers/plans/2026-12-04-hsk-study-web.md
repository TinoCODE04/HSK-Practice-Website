# HSK Study Web Implementation Plan

> Historical initial plan. The latest user change removes all free-review/flashcard functionality and uses two mastery states (learning by default, mastered), without per-item badges. Follow the current spec.md and simplified-study-design.md; this original plan is retained as history.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task-by-task. Independent source-content work may use the explicit dispatching-parallel-agents workflow. Steps use checkbox syntax.

**Goal:** Deliver the user's real HSK4–6 study app, PostgreSQL catalog and persistent local study records, with measured content coverage.
**Architecture:** Next.js serves content through a pg-backed repository and read-only public APIs. IndexedDB stores personal records and sessions. Python imports verified PDF-derived records; JSON content files are reproducible import inputs, not a hidden runtime substitute for PostgreSQL.
**Tech Stack:** Next.js, React, TypeScript, Tailwind, shadcn/ui, PostgreSQL/pg, IndexedDB, Python.
**Spec:** ../../spec.md

## Global Constraints
- No login, user accounts, SRS, due-date scheduler, Supabase, fake audio or fake AI grading.
- HSK4/5/6 all implemented; original PDFs unchanged; exact catalog ranges/counts preserved.
- Meaningful content and feature coverage reported separately; empty translations/examples never counted complete.
- Personal state local only, exportable, validated and reversible. Database secret server-only.

## Review Focus
- Tone-free pinyin and Chinese/Thai searches work with real source strings.
- Different readings/senses and shared boundary PDF pages do not lose entries.
- Rapid local changes survive refresh; storage hydration does not overwrite saved state.
- Malformed or incompatible backups cannot destroy existing notes/drafts; merge uses stable IDs.
- Per-level base/cumulative filtering applies to progress totals, study sessions and exercises consistently.

## Task 1: Source catalog and content contracts
Files: scripts/extract_sources.py, tests/test_extraction.py, data/{vocabulary,characters,sources,grammar,exams,questions}.json.
Contract: each vocabulary record has id, sourceNumber, level, word, pinyin, pos, zh, en, th, topic, collocations[], examples[{zh,en,th}], grammarIds[], relatedIds[], source and quality. Grammar has id, level, category, title, pattern, zh/en/th, examples[], commonErrors[], source. Characters have id, char, kind(read/write), level, pinyin[], words[], source. Questions have id, level, type, prompt, options[], answer, explanation, relatedIds[], sourceKind, passage?, audio?, image?.
- [ ] Write extraction/count/boundary tests; observe RED.
- [ ] Extract original sources and enrich traceably; preserve homographs and normalize font forms.
- [ ] Run tests, source counts and coverage audit; record exact enrichment gaps.

## Task 2: Runnable Next app and PostgreSQL
Files: package.json, app/layout.tsx, app/globals.css, components/ui/*, lib/types.ts, lib/db.ts, lib/repository.ts, migrations/001_catalog.sql, scripts/{migrate,import-content,local-db}.mjs.
- [ ] Install pinned compatible dependencies and official shadcn components.
- [ ] Add database import/query/count tests before repository logic; observe RED.
- [ ] Create catalog JSONB tables with indexed identity/level/search columns, pg Pool, parameterized queries and pagination.
- [ ] Start real local PostgreSQL (existing service or project-local binaries), migrate, import and verify counts.

## Task 3: Local personal state
Files: lib/progress-core.ts, lib/local-store.ts, components/study-provider.tsx, tests/progress.test.ts.
Interfaces: ProgressDocument {schemaVersion,catalogVersion,exportedAt,records,attempts,drafts,settings,sessions}; records keyed by stable content id; four mastery states independent of favorite/note/confusing.
- [ ] Tests for roundtrip, invalid backup rejection, merge, filter scope and note preservation; observe RED.
- [ ] Implement IndexedDB transactions, hydrated context, backup import/export, resumable sessions and confirmed reset.
- [ ] Verify rapid changes and reload preserve real data.

## Task 4: All study surfaces
Files: components/{shell,vocabulary,grammar,characters,flashcards,practice,writing,collections,stats,settings,exam-guide}.tsx, app/*/page.tsx, app/api/*/route.ts.
- [ ] Implement common shell and real home data; then vocabulary list/detail with multilingual search/filters and speech availability.
- [ ] Implement full source grammar/character browsers and linked detail content.
- [ ] Implement manual flashcards, real question attempts/mistakes, level-specific reading, writing timer/count/draft and exam guides.
- [ ] Implement collections, scoped statistics, settings and backup preview/merge.

## Task 5: Verification and handoff
Files: tests/browser.*, README.md, docs/{coverage,verification,ledger}.md, .env.example.
- [ ] Run source, progress and repository tests, TypeScript and production build.
- [ ] Browser checks at desktop/mobile: search, level filters, mastery reload, note, card resume, quiz/mistake, writing draft, export/import/reset.
- [ ] One batched defect correction and confirmation pass; fresh independent review of important behavior.
- [ ] Report real run URL, startup scripts, catalog/enrichment counts and any remaining limitations without claiming absent content complete.
