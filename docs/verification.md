# Verification evidence

Status: user resumed on 7 October 2026 (Asia/Kuala_Lumpur). Multiple-checkpoint text authoring verified locally with the live backend. Public deployment awaits Cloudflare authorization; full release unfinished.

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

Desktop author and learner screens were visually inspected. Sign-in was also checked at an actual measured 390px viewport without horizontal overflow. A later attempted 390px override for author/learner pages still measured 1440px, so those captures are **desktop evidence only**. Mobile author/learner and actual-phone checks remain pending.

Local screenshots are in ignored `.private/evidence/`. Fictional test IDs are recorded in `.private/test-fixtures.json`.

## Not yet verified or implemented

- Cloudflare Pages deployment, public origin redirects and deep-link refresh.
- A second real author, foreign-owner hosted API checks and real network concurrency.
- Photos, server image processing and map guidance. Multiple-checkpoint text editing is now implemented and locally live-tested.
- Mobile author/learner layout and actual-phone sign-in, upload, GPS and viewing.
- Backup/restore, scoped fixture cleanup, quota/resource failures and final-release verification.
- Hosted Google return URLs and cross-device sign-in remain pending. Google-only backend providers are now verified.

## Resumed run, 7 October 2026

- 42 app tests and four local PostgreSQL integration tests passed, with lint, TypeScript checking and production build. New regressions cover checkpoint addition, confirmed removal, stable identity/order, unsaved coordinate retention when switching, empty-tour restart, delayed-save reordering, the 100-checkpoint boundary and internal navigation recovery. Three missing controls and one selection defect were reproduced before their implementation/fix.
- Real backend: created a separate fictional three-checkpoint tour, filled text/coordinates/activity, moved point 3 to the beginning, saved and reloaded. The complete order returned as 3/1/2. Published it to a separate stable share and opened it on the learner origin. The learner jumped directly to the final checkpoint and read its explanation without GPS permission.
- Author and learner viewport measurements: window width390, document client375, scroll375, no horizontal overflow. Screenshots in .private/evidence. These establish narrow browser layout only. Full-page capture timed out once; viewport capture succeeded.
- Supabase provider dashboard saved and showed Email Disabled and Google Enabled. Other providers and anonymous sign-ins are disabled.
- Cloudflare Free account ready; Pages project fyp-educational-tours created. No deployment completed. CLI consent timed out; dashboard file upload was blocked by the extension's file-URL permission being off. No additional permission was enabled by the agent.
- A six-check signed-out Playwright smoke harness is ready. Configuration failure and discovery were checked; it has not run against a hosted website. Its single-checkpoint test fixture cannot establish jumping over intermediate checkpoints.
- Two fictional tours remain in the scoped .private/test-fixtures.json manifest. Neither fixture cleanup nor a physical-phone check has run.
