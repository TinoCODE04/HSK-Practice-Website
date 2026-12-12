# Username availability and readable avatar names

Goal: Show registration username availability inline while typing, and name new private thumbnails with a readable account folder and the source filename stem. Keep user-ID ownership, legacy-avatar reads, failure reconciliation and private access. Honor the user's preceding explicit request to retain every successfully uploaded thumbnail.

Design: Reuse Better Auth's normalized /is-username-available endpoint with a 350ms debounce, aborted stale requests, live English feedback and server uniqueness enforcement. New Blob paths use avatars/<username>--<short stable owner hash>/<sanitized original stem>--<UUID>.jpg. Store each object's actual pathname in hsk_avatar_cleanup so renamed accounts and old hashed paths remain readable and deletable. Preserve the original name in metadata; don't retain original image bytes. Existing original names were never saved and cannot be reconstructed. Vercel's folder metadata columns cannot be changed by this app.

- [x] Add and run failing browser availability checks and filename safety tests.
- [x] Implement the availability hook, registration feedback, submission guards and rate limit.
- [x] Implement safe readable names, pathname persistence, backwards-compatible reads/cleanup, and preserve source filename through browser compression. Mark successful objects retained atomically; reconcile only failed candidates.
- [x] Apply/check additive pathname/original_name/retained columns locally and in Neon.
- [x] Verify real private Blob upload/read/replacement/removal, legacy paths and username-change ownership; inspect desktop/mobile. Profile browser checks 11/11 pass. Username browser checks pass. Real Blob history test passes including a deterministic cleanup/replacement race and Unicode names; synthetic objects removed.
- [x] Run tests, typecheck, build and a focused independent review. Final unit run: 116 pass, 10 optional integration tests skipped, zero failures; typecheck/build pass. Final username browser run waits for the hydrated configured form and passes. Local/Neon migration checks report no pending changes. No push/deploy. Independent review found a stale cleanup snapshot race; fixed with shared user/candidate row locks and re-reviewed with no remaining important findings.
