# Learning overview and active study time

User requested direct implementation: minimal Chinese dashboard, real graphs, when/how long learning occurred, existing green/white style, desktop and mobile. No SRS. No invented historical durations. Concept preview generated before coding; use native CSS/SVG charts, not the preview bitmap in the app.

## Design

- Compact title/date/continue link; three uncluttered metrics: today's active time (all levels), vocabulary mastery (selected level/scope), actual practice correctness (selected level).
- Main 7/30-day time chart and smaller mastery ring; compact learning links.
- Recent learning intervals with start/end/time spent, pagination; module time distribution. Loading/error/empty states, keyboard access, reduced motion, mobile layout.
- Time totals always explicitly all levels; mastery/attempt scope explicit. No large marketing copy.

## Implementation

1. Shared contract `lib/study-time-types.ts`. Separate additive PostgreSQL session table, authenticated same-origin API, idempotent interval checkpoints. UTC storage, browser IANA timezone for daily aggregation. Union overlapping intervals so concurrent tabs/devices do not inflate overall totals.
2. Foreground learning tracker. Exclude home/settings/account/stats/search. Pause when hidden/unfocused or after 120 seconds idle; don't count sleeping computer gaps. Checkpoint every 20 seconds and on route/visibility/pagehide/logout. Account-keyed IndexedDB outbox, retry feedback, existing unsaved-editor logout safeguard. Each module/level interval has stable ID.
3. Replace HomePage and scoped dashboard CSS. Real data only. Continue correct reader index. Native responsive accessible charts.
4. Include interval data in JSON backup/import/reset without touching public content; validate and report any partial failure clearly. Add documentation for timing and local/cloud migration.
5. Verify clock pause/idle/sleep, timezone midnight/DST/overlap, dedup/import/ownership, APIs, real browser dashboard/learning/return, mobile overflow, backup and account regressions. Compare browser screenshot to the concept. Keep dev preview running; no push/deploy.

## API contract

`GET /api/account/study-time?days=7|30&timeZone=Asia/Shanghai&offset=0`: StudyTimeOverview, recent page size 8. `GET ?export=1`: `{userId, learningTime:{version:1,intervals:LearningInterval[]}}`.

`GET ?generation=1`: `{userId,generation}`. `POST`: `{ownerId, interval:LearningInterval,generation}` checkpoint, `{userId,generation}` on success. Existing ID can extend endedAt only; start/module/level cannot change. Same ID owned by different user must not affect that user. Reset/replace increments the account generation in the transaction; delayed previous-generation POSTs receive `409 / STUDY_TIME_RESET` and cannot restore deleted history.

`PUT`: `{ownerId,mode:'merge'|'replace',learningTime:LearningTimeBackup}` validated import; transactional per table; same-origin and session-owned. Merge preserves greatest endedAt on duplicate stable ID. `DELETE`: `{ownerId}` clear current account's time intervals. All authenticated, no-store, payload bounded, clear errors; ownerId is a precondition only.

Shared types are in `lib/study-time-types.ts`. Backup extension `learningTime` is outside the existing progress document, avoiding heartbeat writes to large progress JSON. Settings export/import handles it separately, explicit partial-result messages.

## Delivery

Document migrations/commands, actual verification and any external deployment work remaining. New time history starts at feature activation; old progress is preserved.

## Verification and delivery (2026-12-12)

- Implemented all planned sections, foreground tracking, account persistence and backup extension. Recent rows cover all history, while chart/distribution cover the chosen 7/30 days; this distinction is documented.
- Generated concept compared with real desktop and mobile screenshots. Preserved the app shell and green/white palette, three open metrics, a dominant bar chart and narrower mastery ring. Final type/spacing is more compact than the concept to follow the user's repeated requests. No preview bitmap is embedded in the product.
- Browser QA covers 1440, 1280, 768 and 390px widths, real empty state, scope counts, chart keyboard navigation, range switching, pagination, saved word continuation, actual foreground time, read/save failure recovery, export/merge/replace/reset and account isolation. Twelve overview checks passed.
- Full Node suite: 101 passed, 9 gated integration checks skipped. Dedicated local study-time PostgreSQL/API run: all 5 passed, including a deterministic checkpoint queued behind a reset and failed-replace rollback. Production build and TypeScript passed.
- Read-only independent review found and then verified fixes for delayed checkpoints resurrecting reset data and invalid device-clock rows blocking intentional reset. No remaining Critical/Important findings in the reviewed scope.
- Local and configured Neon databases migrated additively; cloud migration check returned no pending tables/alterations/indexes. Public learning content was not reimported. No website deployment or Git push was performed.
- User/maintenance guide: `docs/learning-overview.md`. Development preview remains on port 3000.
