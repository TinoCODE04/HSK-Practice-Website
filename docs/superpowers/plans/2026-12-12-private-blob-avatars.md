# Private Blob avatars implementation plan

> Execute inline using executing-plans; keep existing local preview and user changes.

**Goal:** Store only normalized small avatars in Private Blob; keep account ownership in Neon and preserve existing avatars.

**Architecture:** The browser accepts originals up to 10 MiB and reduces them to a 256px JPEG before upload. The server independently validates the upload, writes the thumbnail to an owner-scoped random Blob path, and stores an authenticated local image URL in existing `hsk_user.image`. Private GET checks the current session and exact current image; replacement/removal uses a database compare-and-swap and cleans up only owned old objects. Old data URIs and Google images stay compatible. No original retention, automatic migration, public bucket or schema migration.

**Stack:** Existing Next.js, Better Auth, PostgreSQL, sharp; installed @vercel/blob 2.9.0 with OIDC.

- [x] Add failing tests for private reads, ownership, upload/save failure cleanup, concurrent replacement and removal.
- [x] Implement storage service with injected dependencies for unit tests; keep Blob credentials on server.
- [x] Wire avatar routes and client-side thumbnail preparation, 10 MiB copy and limits.
- [x] Verify real private upload/read/delete using a synthetic local account and the configured Blob store; check desktop/mobile and large-original request size.
- [x] Run avatar tests, typecheck and build; inspect dependency audit and narrowly fix a compatible transitive advisory.

Review focus: anonymous/cross-account reads, path tampering, stale image URLs, failed DB writes, concurrent saves, Blob cleanup failure, oversized/malformed images and storage outages. Blob cleanup failure must be explicit and retryable; no unbounded originals are retained.

Ruling: Added `hsk_avatar_cleanup` after failure-path review proved that in-memory cleanup loses failed deletion paths and compensation can delete an ambiguously committed upload. Persist candidates before upload, delay uncertain cleanup 10 minutes, always check the current DB reference, bound writes, and expose retry plus an administrator maintenance command. This requires one additive schema migration instead of the initially planned schema-free approach.

Verification: 113 unit tests passed, 10 environment-gated tests skipped; 11 real PostgreSQL/Private Blob profile browser checks passed, including loaded-image rendering and mobile layout. Typecheck and production build passed. `npm audit` reports zero vulnerabilities after the narrow Zod override. Real test Blob objects and synthetic accounts were removed. Neon check returned empty create/alter/indexes arrays. Review findings resolved, including stable-cursor cleanup pagination that skips current avatars. No push/deployment performed.
