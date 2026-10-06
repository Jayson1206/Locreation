# Setup

Project folder: `C:\Users\User\Downloads\Github\FinalYearProject`.

Install with `npm.cmd ci`, run `npm.cmd run dev`, build with `npm.cmd run build`.

Copy `.env.example` to ignored `.env.local`. Use only public browser keys here. Never place a service-role key or Google client secret in a VITE variable.

Supabase project: `uxyejxmhhtwalfhqzuac` (fresh project supplied by the user). Local public configuration is present and Google OAuth is configured. Cloudflare Pages is deployed. Hosted Google return settings, one author's sign-in/session reload and the existing-tour save/publication lifecycle are verified. MapTiler remains unconfigured.

Deployable output: `dist/`. Cloudflare Pages must use the SPA fallback (do not add a top-level 404.html). Free pages.dev address, no paid plan or card. Existing Pages project `fyp-educational-tours` serves https://fyp-educational-tours.pages.dev. On 7 October 2026, build `f7e804f` was deployed through Wrangler direct upload with branch `main`: https://c90ce2e8.fyp-educational-tours.pages.dev. Public deep-link reload and signed-out viewing passed hosted smoke checks.

Google OAuth redirect at Google: `https://uxyejxmhhtwalfhqzuac.supabase.co/auth/v1/callback`.
Supabase saved app redirects: `http://localhost:5173/auth/callback`, `http://127.0.0.1:5173/auth/callback` and `https://fyp-educational-tours.pages.dev/auth/callback`. Site URL is `https://fyp-educational-tours.pages.dev`, verified after reload.
The user approved these exact hosted settings. Existing Google client FYP Tours Web has `https://fyp-educational-tours.pages.dev` as URIs 2, verified by reopening the saved client. Its localhost origin and Supabase redirect were retained.
Only Google is used by the application. User-owned Google client secret belongs in Supabase's provider settings, never this repository.

Maps use MapTiler; configure the public key's allowed origins for the local and hosted app.

No service setup or live authentication is implied by a passing local build.

## Setup progress, 7 October 2026

Local and hosted callback settings above are saved. Google Cloud project ID is solid-pact-510815-p1. The user selected the same real Google author on the hosted app; its dashboard loaded the two owned test tours and retained the session after reload. On deployed build `f7e804f`, the existing three-checkpoint tour's save/reload, private preview, publication update, unpublish and republish passed live hosted checks. An anonymous public read returned the published three-checkpoint content without an author session. This does not establish hosted new-tour creation, a second author or an actual phone. Photos and map pin features remain unimplemented; MapTiler is unconfigured. See verification.md for the exact evidence and limits.

Migrations 202610060001_core.sql, 202610060002_publication.sql and 202610060003_draft_read_lock.sql have been applied manually through the fresh project's SQL editor. Before the first CLI db push, link this exact project and reconcile migration history using Supabase migration repair for these three versions after verifying the schema. Do not re-run CREATE TABLE statements blindly, reset the project or delete data. No CLI management credential has been configured yet.

Google-only backend providers are saved: email/phone/other providers disabled, Google enabled. Wrangler authorization recovered with a fresh same-scope login after the previous callback's local receiver expired after 120 seconds. The existing Pages project was then deployed successfully. The public build archive is ignored .private/fyp-website-build.zip. See continuation.md for the exact next step.

Implementation paused at the user's request after the hosted text-workflow checks on 7 October 2026. Resume only on the user's request. No scheduled wake, continuation or monitoring exists; photos and maps have not been started.
