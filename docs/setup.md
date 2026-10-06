# Setup

Project folder: `C:\Users\User\Downloads\Github\FinalYearProject`.

Install with `npm.cmd ci`, run `npm.cmd run dev`, build with `npm.cmd run build`.

Copy `.env.example` to ignored `.env.local`. Use only public browser keys here. Never place a service-role key or Google client secret in a VITE variable.

Supabase project: `uxyejxmhhtwalfhqzuac` (fresh project supplied by the user). Local public configuration is present. Google OAuth is configured. Cloudflare deployment and MapTiler remain pending.

Deployable output: `dist/`. Cloudflare Pages must use the SPA fallback (do not add a top-level 404.html). Free pages.dev address, no paid plan or card. Pages project fyp-educational-tours exists, intended hostname https://fyp-educational-tours.pages.dev. No successful deployment is recorded yet.

Google OAuth redirect at Google: `https://uxyejxmhhtwalfhqzuac.supabase.co/auth/v1/callback`.
Supabase allowed app redirects: `http://localhost:5173/auth/callback`, `http://127.0.0.1:5173/auth/callback`, and the exact hosted `https://<project>.pages.dev/auth/callback` once assigned.
Only Google is used by the application. User-owned Google client secret belongs in Supabase's provider settings, never this repository.

Maps use MapTiler; configure the public key's allowed origins for the local and hosted app.

No service setup or live authentication is implied by a passing local build.

## Setup progress at pause

Google OAuth is configured and one real sign-in succeeded. The two local callback URLs above are saved. Google Cloud project ID is solid-pact-510815-p1. Cloudflare Pages and MapTiler remain pending.

Migrations 202610060001_core.sql, 202610060002_publication.sql and 202610060003_draft_read_lock.sql have been applied manually through the fresh project's SQL editor. Before the first CLI db push, link this exact project and reconcile migration history using Supabase migration repair for these three versions after verifying the schema. Do not re-run CREATE TABLE statements blindly, reset the project or delete data. No CLI management credential has been configured yet.

Google-only backend providers are saved: email/phone/other providers disabled, Google enabled. Cloudflare Free account and Pages project are ready; deployment access awaits user confirmation. The public build archive is ignored .private/fyp-website-build.zip. See continuation.md for the exact next step.
