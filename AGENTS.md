<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Git workflow

The user requires working directly on `main`. Do not create feature branches or worktrees unless the user explicitly requests them. Do not push or deploy without authorization.

## Local preview mode

The user wants page code and CSS edits to update the running website automatically.
`start.ps1` defaults to Next.js development mode at `http://127.0.0.1:3000`, including the local PostgreSQL startup.
Preserve this development preview when finishing local edits; use production mode only when explicitly requested.
`-Production` runs the built website; `-Rebuild` builds and runs production. `-Development` remains a compatible explicit alias for the default.
The installed Next.js isolates development artifacts in `.next/dev`, so a production build can be checked without replacing the live development preview.
