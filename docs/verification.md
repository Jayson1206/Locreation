# Verification evidence

Status: user resumed on 7 October 2026 (Asia/Kuala_Lumpur). Multiple-checkpoint text authoring verified locally with the live backend. The public website is deployed and 6/6 signed-out hosted smoke checks passed. Hosted authentication settings are saved and verified, and Google reached the real account chooser. Successful hosted sign-in and live hosted author save/publish remain pending; full release unfinished.

## Automated checks executed, 6 October 2026

- 34 unit/UI tests passed: content validation, unrestricted checkpoint selection, plain-text rendering, auth errors/return paths, delayed saves, explicit saving, private preview and recovery.
- Four local PostgreSQL integration tests passed using PGlite: ownership, direct-write denial, invalid-payload rollback, revision conflicts, stable snapshots, private edits and unpublish/republish.
- Lint, TypeScript checking and production build passed on the implementation at `a6afc46`. The build reports a large-bundle warning (approximately 648 kB uncompressed); route splitting remains pending.
- npm audit reported zero vulnerabilities after overrides for MapLibre 6.4.1 and Sharp 0.35.5. MapTiler SDK integration is still pending; the override has not been verified through a real map.

## Live checks executed, 6 to 7 October 2026

Environment: Chrome on Windows, frontend at `http://127.0.0.1:5173`, real Supabase project `uxyejxmhhtwalfhqzuac`.

- Google OAuth completed with one real account selected by the user. The author dashboard loaded and the session survived a page reload.
- Created an explicitly fictional test tour; saved title, introduction, checkpoint guidance, coordinates (0,0), explanation and optional activity.
- Reloaded and confirmed saved fields came back from Supabase.
- Published and opened the tour through a separate `http://localhost:5173` origin. That origin first redirected /author to sign-in, confirming it had no author session; its public tour route then loaded the checkpoint.
- Saved private explanation changes. Reloading the learner page still showed the old published explanation.
- Published updates to the same share ID. The already-open learner retained the old snapshot; reloading displayed the new version.
- Unpublished: the already-open snapshot remained readable, but reload showed tour unavailable.
- Republished: the same link loaded the tour again.
- Anonymous REST calls: unknown public share returned HTTP 200/null; raw draft table and get_draft RPC returned permission denied (401).

These are live backend checks with a local frontend. They do **not** establish public web hosting, another physical device, a second Google identity or simultaneous requests over separate database connections.

## Review and layout evidence

An independent read-only foundation review found three recovery defects. Each was reproduced with a failing regression, then fixed: original recovery revision now survives repeated reloads; invalid coordinate recovery retains text; raw partial coordinate input survives preview and is included in dirty tracking. The nine targeted recovery/editor/reducer tests passed after the fix; the full 34-test UI/unit suite then passed. No whole-release review is claimed.

Desktop author and learner screens were visually inspected. Sign-in was also checked at an actual measured 390px viewport without horizontal overflow. A later attempted 390px override for author/learner pages still measured 1440px, so those captures are **desktop evidence only**. The resumed-run evidence below records subsequent measured narrow author/learner checks. Actual-phone checks remain pending.

Local screenshots are in ignored `.private/evidence/`. Fictional test IDs are recorded in `.private/test-fixtures.json`.

## Not yet verified or implemented

- Successful hosted Google sign-in and live hosted author save/publish. Hosted origin/return settings, Pages deployment and public deep-link refresh are verified.
- A second real author, foreign-owner hosted API checks and real network concurrency.
- Photos, server image processing and map guidance. Multiple-checkpoint text editing is now implemented and locally live-tested.
- Full hosted author/editor layout and actual-phone sign-in, upload, GPS and viewing. Narrow local author/learner layout and hosted signed-out viewer/sign-in screens have browser viewport evidence below.
- Backup/restore, scoped fixture cleanup, quota/resource failures and final-release verification.
- Cross-device sign-in remains pending. Hosted Google return URLs and Google-only backend providers are verified.

## Resumed run, 7 October 2026

- 42 app tests and four local PostgreSQL integration tests passed, with lint, TypeScript checking and production build. New regressions cover checkpoint addition, confirmed removal, stable identity/order, unsaved coordinate retention when switching, empty-tour restart, delayed-save reordering, the 100-checkpoint boundary and internal navigation recovery. Three missing controls and one selection defect were reproduced before their implementation/fix.
- Real backend: created a separate fictional three-checkpoint tour, filled text/coordinates/activity, moved point 3 to the beginning, saved and reloaded. The complete order returned as 3/1/2. Published it to a separate stable share and opened it on the learner origin. The learner jumped directly to the final checkpoint and read its explanation without GPS permission.
- Author and learner viewport measurements: window width390, document client375, scroll375, no horizontal overflow. Screenshots in .private/evidence. These establish narrow browser layout only. Full-page capture timed out once; viewport capture succeeded.
- Supabase provider dashboard saved and showed Email Disabled and Google Enabled. Other providers and anonymous sign-ins are disabled.
- Cloudflare Free account ready; existing Pages project `fyp-educational-tours` deployed successfully by Wrangler direct upload with branch `main`, build `f7e804f`. Stable website https://fyp-educational-tours.pages.dev; deployment https://c90ce2e8.fyp-educational-tours.pages.dev. The initial authorization callback failed because Wrangler's local receiver expired after 120 seconds. A fresh same-scope login succeeded. The earlier dashboard upload was blocked by the extension's file-URL permission; no extension permission change was needed for CLI deployment.
- Hosted smoke run: `FYP_E2E_URL=https://fyp-educational-tours.pages.dev`, `FYP_E2E_SHARE_ID=deaf3e57-bc69-4bf6-8487-22dd982618be`, `npm.cmd run test:e2e`, 6/6 passed against the real hosted site and Supabase. Fresh signed-out contexts verified the author route guard, the published single-checkpoint tour and deep-link reload, an unavailable link, noindex response headers and no horizontal overflow at desktop and 390px. The fixture cannot establish jumping over intermediate checkpoints. Configuration failure and test discovery also passed their earlier checks.
- Separate manual hosted learner check: Chrome opened `https://fyp-educational-tours.pages.dev/t/64e15229-9abe-4a54-a4b1-9bab2910c1b0`, loaded the three-point route and clicked `3 Example point 2 Finish` directly from the start. The article showed Example point 2 and `3 of 3`. This verifies direct selection of the final checkpoint on the real hosted site; it is separate from the six automated single-checkpoint checks.
- The user approved the exact hosted settings. Supabase Site URL `https://fyp-educational-tours.pages.dev` was saved and verified after reload; exact callback `https://fyp-educational-tours.pages.dev/auth/callback` was added while keeping both local callbacks. Existing Google client FYP Tours Web's hosted origin was saved as URIs 2 and verified by reopening the client, preserving its localhost origin and Supabase redirect.
- Hosted `/author` redirected to sign-in, and Continue with Google reached the real Google account chooser. The user has been asked to select the same test author. Successful hosted sign-in and the live hosted author save/publish flow remain pending. No physical-phone, second-author or real network concurrency result is claimed.
- Two fictional tours remain in the scoped .private/test-fixtures.json manifest. Neither fixture cleanup nor a physical-phone check has run.
