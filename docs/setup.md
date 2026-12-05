# Setup

Repository: C:\Users\User\Downloads\Github\FinalYearProject. Branch: feat/ai-authoring-photo-matching.

Website brand: Locreation. Tagline: Turn places into experiences. The primary Pages address is https://locreation.pages.dev. The previous Pages project remains available for existing links. Supabase and Google project/client labels and the MapTiler key label remain historical service identifiers.

## Local application

Use Node 24 and npm. Run npm.cmd ci, then npm.cmd run dev. The configured development origin is http://127.0.0.1:5173.

.env.local is ignored and contains only VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY and VITE_MAPTILER_KEY. Follow .env.example for another checkout. Never place a service-role key, management token, Google secret or author session in browser configuration.

## Existing services

- Website: https://locreation.pages.dev. Cloudflare Pages project locreation, Free, direct uploads. The previous fyp-educational-tours project remains online at https://fyp-educational-tours.pages.dev.
- Supabase: project uxyejxmhhtwalfhqzuac, https://supabase.com/dashboard/project/uxyejxmhhtwalfhqzuac.
- Google Cloud: solid-pact-510815-p1, FYP Educational Tours. Web client FYP Tours Web.
- MapTiler: Free account and public origin-restricted key named FYP Educational Tours. Allowed hosts: locreation.pages.dev, fyp-educational-tours.pages.dev, localhost and 127.0.0.1. No wildcards are allowed.
- No card, paid plan or trial was enabled during this setup.

Supabase Google provider holds the client secret entered directly by the user. Google is enabled; email, other providers and anonymous sign-ins are disabled. Learners do not create an anonymous auth account.

Google callback: https://uxyejxmhhtwalfhqzuac.supabase.co/auth/v1/callback.
Supabase Site URL: https://locreation.pages.dev.
Allowed app callbacks: https://locreation.pages.dev/auth/callback, https://fyp-educational-tours.pages.dev/auth/callback, http://127.0.0.1:5173/auth/callback and http://localhost:5173/auth/callback.
Google authentication runs through the unchanged Supabase callback above. The new frontend callback is configured in Supabase; no Google OAuth client change was needed.

## Database and photos

Migrations001 to005 are applied. Versions001-003 were applied manually;004 and005 through the authorized CLI Management API query. The Supabase migration-history table has not been repaired. Do not run db push, reset or repeat CREATE TABLE blindly. Verify the live schema and repair the five applied versions before switching to CLI migration synchronization. For a separate empty project, apply all versioned files in order.

Private bucket tour-photos accepts JPEGs at most 2,000,000 bytes. There are no browser Storage write/delete policies. Upload and signing use server credentials supplied by Supabase to Edge Functions, never retrieved into this checkout.

Functions upload-photo and sign-photos explicitly verify author sessions or the exact live publication. verify_jwt=false is deliberate because publishable-key requests and public learners are handled inside the functions. Do not remove those explicit checks. The temporary media-spike endpoint has been deleted.

The user completed Supabase CLI login interactively. Deployment does not require collecting a database password or service key:

```powershell
npx.cmd supabase functions deploy upload-photo sign-photos --project-ref uxyejxmhhtwalfhqzuac --use-api
```

For a reviewed new forward migration, the existing no-Docker route is:

```powershell
npx.cmd supabase db query --linked --project-ref uxyejxmhhtwalfhqzuac --file supabase/migrations/<new-file.sql> --output json
```

This command can execute writes. Review the exact SQL file first. Backup scripts use only SELECT statements.

## Website deployment

```powershell
npm.cmd run check:config
npm.cmd run build
npx.cmd wrangler pages deploy dist --project-name locreation --branch main --commit-dirty=true
```

The npm deploy script explicitly targets locreation. The old project retains its last deployed frontend and shares the same backend; it is not an automatic mirror of future deployments. Deploy to fyp-educational-tours explicitly if a future frontend fix must also reach legacy links. Photo-function CORS permits both exact HTTPS origins plus the two local origins.

Wrangler is authorized for the existing account with limited Pages deployment scope. If login expires, use its normal interactive login; do not paste credentials into chat. The output dist uses Cloudflare's SPA fallback and public/_headers with noindex. Do not add a top-level 404.html.

The explicit MapLibre worker is bundled by Vite. MapLibre 6.4.1 replaces the incompatible MapTiler SDK while retaining MapTiler tiles, legal attribution and the linked logo. The map is loaded lazily. A large-bundle build warning remains.

## Hosted checks

```powershell
$env:FYP_E2E_URL='https://locreation.pages.dev'
$env:FYP_E2E_SHARE_ID='deaf3e57-bc69-4bf6-8487-22dd982618be'
$env:FYP_E2E_MEDIA_SHARE_ID='4a44f9c7-f630-4993-87ad-c9c763f13e39'
npm.cmd run test:e2e
```

These are explicitly published fictional fixtures, not production-content assumptions. Missing configuration fails the test run.

Additional live permission and overlapping-request checks run through tests/hosted/live-checks.html on an already authenticated development origin. mode=foreign requires a different Google author and the published photo fixture. Keep the temporary compiled harness out of final deployments. The harness uses its own session internally and exports only a safe report. Do not capture JWTs or session files.

```powershell
npm.cmd run test:hosted -- .private/concurrency-report.json
npm.cmd run test:hosted -- .private/foreign-report.json
```

These commands validate the reports from the actual browser runs, not new network execution. Reports must be successful, match this project and be less than 24 hours old. The execution-ledger ruling replaces private-session capture with browser-run verification. Automated tests do not establish physical-phone behavior.

## AI authoring and optional photo comparison

The approved implementation uses server-side Gemini structured text proposals and a separate local OpenCV worker. Set GEMINI_API_KEY only in Supabase secrets, GEMINI_MODEL=gemini-3.5-flash-lite and AI_DEVELOPMENT_AUTHOR_IDS to the explicitly confirmed adult development author UUIDs. The key must never appear in VITE settings, chat or tracked files. An empty allowlist disables all provider use. No billing is configured by this work.

AI starts with at most ten checkpoints, ten explicitly selected source photos, six MB of combined JPEG bytes and 60,000 transmitted text characters. Requests use experience-v1, an 8,000 output-token cap and one bounded provider dispatch. Existing manual limits remain 100 checkpoints and five photos per checkpoint.

The public VITE_ENABLE_PHOTO_MATCHING switch defaults false. Both hosted origins must receive compatible readers after the AI migration and before the matching migration/new writes. Enable the same build on both origins only after that sequence. Runtime vendor bytes and license are recorded in public/vendor/opencv/4.13.0/manifest.json. npm dev/build also builds the classic worker; restart development after changing worker code.

Gemini Free is approved only for the user's fictional, non-sensitive development examples. Study provider, storage, retention and access arrangements remain undecided. The RM100 evaluation budget does not authorize enabling paid services.
