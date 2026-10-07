# Implementation handover: 7 October 2026

Paused at the user's explicit request on 7 October 2026 after hosted text-workflow verification. The public website is deployed at https://fyp-educational-tours.pages.dev. Hosted Google sign-in, session reload and the existing three-checkpoint tour's save, preview, publication update, unpublish and republish are now verified on build `f7e804f`. Six signed-out hosted smoke checks passed earlier. Photos and map pin features remain unimplemented, and the full prototype is unfinished. The user intends to resume tomorrow; resume only when requested. No scheduled continuation, wake or monitoring exists.

## Work location and branch

All project work is in `C:\Users\User\Downloads\Github\FinalYearProject`, branch `feat/manual-tour-website`.

Preserve the two pre-existing deleted 5 October planning files. They were not staged. No Git remote or push is configured. Do not restore the old Fieldnotes implementation or build a second nested app.

## Services configured

- Supabase project `uxyejxmhhtwalfhqzuac`, dashboard https://supabase.com/dashboard/project/uxyejxmhhtwalfhqzuac.
- Google project `solid-pact-510815-p1`, FYP Educational Tours, OAuth client FYP Tours Web.
- User entered the Google client secret directly into Supabase. Never request it in chat or store it in the repository.
- Google callback: `https://uxyejxmhhtwalfhqzuac.supabase.co/auth/v1/callback`.
- Supabase Site URL is `https://fyp-educational-tours.pages.dev`, verified after reload. Allowed app callbacks include `https://fyp-educational-tours.pages.dev/auth/callback` and both retained local URLs: `http://127.0.0.1:5173/auth/callback` and `http://localhost:5173/auth/callback`.
- The user approved the exact hosted settings. Existing Google client FYP Tours Web now has the hosted origin as URIs 2, verified by reopening the client after save. Its localhost origin and Supabase callback remain configured.
- Google-only backend configuration verified: Email Disabled, Google Enabled; other providers and anonymous sign-ins disabled.
- The user selected the same real Google author for the hosted app. The dashboard loaded the two owned test tours, and reload preserved the hosted session. This is one identity, not a second-author verification.
- Migrations 202610060001, 202610060002 and 202610060003 were applied through the SQL editor. Repair migration history before CLI db push; do not blindly repeat CREATE TABLE or reset data. The media migration must use version 004 or higher.
- Ignored .env.local contains only public app configuration. No service-role or management token was collected. MapTiler remains unconfigured.
- User created/signed into Cloudflare Free. Account ID `d581435d0ddfdebd2694583b1007d369`. Existing Pages project `fyp-educational-tours` now serves https://fyp-educational-tours.pages.dev. Build `f7e804f` was deployed by Wrangler direct upload with branch `main`; deployment URL https://c90ce2e8.fyp-educational-tours.pages.dev. This was a direct upload, not a Git push.
- Wrangler's limited OAuth callback initially failed because its local receiver expired after 120 seconds. A fresh login with the same account:read, user:read and pages:write scope plus Wrangler's offline access succeeded. The earlier dashboard upload failed because the extension's file-URL permission was off; no extension permission change was needed for the successful CLI deployment. Do not reuse expired callback codes.
- No card, paid trial or billing was enabled.

## Current implementation

Google sign-in, owned dashboard, multiple-checkpoint editor, add/remove confirmation/reorder, explicit saves, coordinate validation/recovery, private preview, publish/update/unpublish, stable links and unrestricted learner navigation.

Photos and map pin placement are not implemented. Numeric coordinate fields are temporary scaffolding.

All 42 app tests, four PostgreSQL integration tests, lint and the production build pass. A build-size warning remains. Live local-frontend/real-Supabase checks verified three complete checkpoints reordered 3/1/2, saved, reloaded, published and freely viewed. Local author and learner viewport checks measured 390px with no horizontal overflow. These local checks do not establish an actual phone or hosted authoring.

The hosted smoke harness is in playwright.config.ts and tests/e2e/public-viewer.spec.ts. Earlier on 7 October 2026, `npm.cmd run test:e2e` with `FYP_E2E_URL=https://fyp-educational-tours.pages.dev` and `FYP_E2E_SHARE_ID=deaf3e57-bc69-4bf6-8487-22dd982618be` passed 6/6 checks against the real hosted website and Supabase. It verifies the signed-out author guard, a published single-checkpoint tour and deep-link reload, an unavailable link, noindex headers and no horizontal overflow at desktop and 390px. It intentionally fails when required configuration is absent. These automated checks alone do not establish hosted Google sign-in, hosted saves, multiple-author access or a physical phone; the separate hosted author checks follow.

Separate manual hosted learner check: Chrome opened `https://fyp-educational-tours.pages.dev/t/64e15229-9abe-4a54-a4b1-9bab2910c1b0`, loaded all three points and selected `3 Example point 2 Finish` directly from the start. The article showed Example point 2 and `3 of 3`. This establishes direct selection across the published three-checkpoint route, separately from the single-checkpoint automated fixture.

Hosted author/publication check, 7 October 2026 MYT, build `f7e804f`: after the user selected the same Google author, the dashboard and existing `[Test] Three checkpoints` editor loaded. Appended `Hosted authoring verified on 7 October 2026.` to point 3's explanation. Save draft reported Draft saved, reload retained that exact value and private preview displayed it. Refreshing the public tour before publication still showed the old explanation. Publish updates succeeded at the same share link; an already-open learner retained the old snapshot until refresh, which showed the marker. An independent anonymous REST read using only the public apikey, without an author bearer/session, returned HTTP 200, three checkpoints and the published marker. Confirmed unpublish left the draft intact and the already-open learner readable, while reload showed unavailable. Republish restored the same link; reload and a direct jump from the first to final checkpoint succeeded.

This hosted check used an existing test tour. It does not establish hosted new-tour creation, a second author, an actual phone, photos, maps or real network races. It does not complete every Task 1 to 4 acceptance item. Hosted evidence paths are `.private/evidence/hosted-author-publish.png`, `.private/evidence/hosted-published-edit.png` and `.private/evidence/hosted-learner-final.png`.

Hosted editor and learner viewport checks both measured width 390, client 375 and scroll 375, without horizontal overflow. An initial author attempt measured 1920 and is not narrow evidence; retargeting the active hosted tab through normal navigation produced the measured 390px result. Fresh captures after the screens rendered were visually inspected: `.private/evidence/hosted-editor-narrow.png` shows the hosted editor controls and `.private/evidence/hosted-learner-narrow.png` shows the final Example point 2 selected. The viewport was then reset. These are browser emulation checks, not a physical phone.

The latest build archive is ignored `.private/fyp-website-build.zip`. Rebuild/repackage after code changes, before uploading.

## Next steps

Do not begin these steps while paused. Continue only after the user requests resume.

1. Finish remaining foundation acceptance evidence: hosted new-tour creation and a second Google author's sign-in/direct ownership checks. Existing-tour hosted sign-in, save, preview and publication lifecycle are verified; do not repeat setup approval or label them pending. Keep credentials out of chat.
2. Implement photos, then maps. Text-only multiple-checkpoint authoring is implemented; Task 6 remains partial until photo integration and complete hosted verification. Task 5 preflight identified exclusive upload claims, uncertain-finalization readback and a hosted no-Docker WASM deployment spike as requirements. See the execution ledger for official source links.
3. Verify the complete hosted author-to-learner workflow including photos and map pins, publication isolation and map/GPS failure access.
4. Complete two-author ownership/race checks, actual-phone checks, backups, operations and scoped cleanup.
5. Final independent whole-branch review and Impeccable UI finish checks. Only the earlier foundation review is complete.

Do not substitute mock data after backend failures or treat local/browser-emulated checks as hosted/physical-device evidence. Fictional fixtures and screenshots are in ignored .private paths. Both test tours remain published in the prototype backend; cleanup has not run.
