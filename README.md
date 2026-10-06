# Educational tours

A fresh manual authoring prototype. Authors use Google sign-in; learners open published links without an account.

**Current state:** the first one-checkpoint save/publish workflow works with live Supabase from the local website. The project is paused at the user's request. This is not the completed hosted release.

## Run locally

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://127.0.0.1:5173. Copy `.env.example` to `.env.local` for another checkout and configure public project values. Never place a privileged key or Google secret in browser variables.

## Checks

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:database
npm.cmd run build
```

The database suite uses real PostgreSQL SQL in a local PGlite engine. It is separate from live Google and hosted service verification.

Read [continuation](docs/continuation.md), [verification](docs/verification.md), [setup](docs/setup.md), and the [approved plan](docs/superpowers/plans/2026-10-06-manual-tour-website.md).

## Remaining scope

Cloudflare Pages hosting, checkpoint photos, adding/removing/reordering multiple checkpoints in the editor, map placement and optional GPS, two-account/live-concurrency tests, physical-phone checks and backup/operations handover. No AI assistance or checkpoint image matching.
