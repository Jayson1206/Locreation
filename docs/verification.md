# Verification evidence

Release checks on 7 October 2026, Asia/Kuala_Lumpur. Live frontend: https://fyp-educational-tours.pages.dev. Backend: Supabase uxyejxmhhtwalfhqzuac. The manual prototype includes Google author sign-in, photos, maps, private preview, publication and unrestricted learner viewing. AI assistance and checkpoint image matching are intentionally absent.

## Automated checks

- 53 app unit/UI tests passed: validation, auth/recovery, checkpoint order, asynchronous saves, upload state, image bounds, map lifecycle/fallback and complete private preview.
- Eight PostgreSQL tests passed using PGlite and all five migrations: ownership, direct-write denial, rollback, revisions, publication isolation, media claims/membership and PT409 conflicts.
- Ten Deno Edge tests passed for image validation/processing and upload cleanup/finalization.
- Six local report-validator tests passed after four reproduced missing/invalid/future timestamp and incomplete/duplicate check-set defects. Reports now require the exact expected successful checks and a valid execution time within the past 24 hours.
- Lint, typecheck and production build passed. Large-bundle warning remains; no performance/load benchmark is claimed. npm audit: zero known vulnerabilities.
- 14 hosted Chromium checks passed at 1440px and 390px: signed-out author guard, public deep-link reload, missing tours, noindex headers, no overflow, actual photo dimensions, map markers/attribution, direct final-checkpoint access, denied GPS, blocked map requests and photo-signing failure. Injected failures do not establish actual provider outage or exhausted quota.

## Live hosted workflow

Chrome on Windows, real frontend and Supabase:

- Google sign-in and session reload passed. Created a new hosted text draft and reloaded saved content.
- Authored a separate three-checkpoint photo/map fixture. The user selected the rotated GPS-bearing test JPEG. The processed photo loaded at 20 by 40 pixels with corrected orientation. Purpose/caption edits survived reload; a real canvas click placed a pin whose coordinates survived saving.
- Private preview includes map, photos and text. Private edits stayed absent from the learner snapshot until Publish updates.
- Updates retained the same share link. An open learner retained its old snapshot until reload. Unpublish made reload unavailable; republish restored the same link. Direct final-checkpoint access succeeded without GPS.
- A second real Google account, selected by the user, had no tours from the first author and saw Draft unavailable on the foreign editor. Five direct requests denied foreign read/save/publish/unpublish and author-photo signing. Safe report: ignored .private/foreign-report.json.
- Four real overlapping HTTP checks passed: save/save, save/publish, publish/unpublish and two requests in flight concurrently. Safe report: ignored .private/concurrency-report.json. No distinct backend connection IDs or every possible lock ordering were measured. test:hosted validates saved reports; it does not execute new network requests.

Two original save/save runs timed out using logical-conflict SQLSTATE40001. A regression reproduced the wrong status. Migration005 changes four functions to PT409 while preserving messages/locking. Deployed definitions were checked; overlapping requests then completed. This fits Supabase's documented PostgREST retry issue; exact project gateway version/retry logs were not observed.

## User-reported actual phone

The user reported that public photo, map and text worked on their phone. They also opened authoring, found their own location, added/pinned a checkpoint, entered test titles/descriptions and uploaded a dog photo. Device/browser details were not supplied. Phone save/reload, publish, marker drag and denied GPS were not explicitly reported. Keep these limits distinct from browser viewport evidence. Preserve the user's tour/photo.

## Image processing, backup and review

A temporary hosted WASM spike passed eight fixture outcomes covering JPEG/PNG/WebP, transparency, rotated EXIF/GPS, near-limit/detailed photos, and animated/over-dimension rejection. The spike function was deleted. Production upload-photo/sign-photos enforce explicit authorization. Browser source limit: 10MB, 40 megapixels and 20,000 pixels per dimension; processed output: JPEG, 1600 per dimension, 2.56 megapixels and two million bytes. Original photos are not retained. Full binary HEIC, Edge CPU/memory profiling and exhaustion were not tested.

Verified private backup .private/backups/2026-10-07-release: ten tours, 24 checkpoints, five publications, three media records and three ready JPEGs. Source consistency, independently re-downloaded sample hash, all file hashes and local PGlite application-data reconstruction passed. Auth/Google secrets are excluded. No hosted restore was performed.

Independent whole-branch review found missing media/maps in direct preview and field remount/focus loss during delayed save. Both received RED-to-GREEN regressions. The temporary live harness's HTTP204 parsing was fixed before successful checks. Final operations review found the report-validator defects recorded above. Source review and runtime evidence are separate.

## Limits and maintenance

No actual 15-minute URL expiry wait, full hosted restore, broad load test or forced quota exhaustion. Initial manually applied SQL left migration history absent; verify/repair it before db push, without resetting/replaying schema creation. Free services may pause/reach quotas. Unreferenced ready photos are retained until draft/publication reconciliation. No Git remote/push/PR exists. The user authorized deleting the latest three recorded text-only race fixtures. Cleanup completed; every other backed-up tour and all photo records were verified present. No pause or scheduled continuation is active.

See setup.md and operations.md for configuration, deployment, quotas, backups and scoped cleanup. Historical text-only results have been superseded by these media/map results.

## Final deployment

Final clean deployment: https://9290b55f.fyp-educational-tours.pages.dev, serving the stable origin. App bundle index-DfRhvQ7f.js. The final hosted rerun passed all 14 checks. Built assets contained no privileged credential values; the Supabase SDK's literal secret-key prefix check is library code, not a credential. The temporary harness path now serves the app's Page not found screen on a fresh request. Only upload-photo and sign-photos remain active. A stale browser-cached harness page was observed once, then a fresh request confirmed removal.

Final desktop and measured 390px screens were visually inspected. Map pins clear zoom controls/logo/attribution after Fit checkpoints. Narrow document client/scroll widths were both375 with viewport390; no overflow. Viewport reset. Screenshot: ignored .private/evidence/final-release.png.

| Requirement | Evidence/status |
|---|---|
| Google-only authors and private ownership | Real author sessions, second-account editor denial and five foreign API checks |
| Manual text/photos/map pins and private preview | Hosted fixture authoring/save/reload/preview; image and map tests |
| Start/finish and free checkpoint access | Three-checkpoint direct final selection; one-checkpoint fixture; no GPS gates |
| Stable publication and private edits | Live update/isolation/unpublish/republish; overlapping HTTP atomic results |
| Map/GPS/photo failure access | Hosted browser-injected failure tests; actual-phone successful GPS reported |
| Phone use | User-reported viewing, location/pin/photo; phone save/reload/publish not explicitly confirmed |
| Free hosted services and operability | Deployed stable URL, verified application backup, operations/restore boundaries |
| AI and image matching deferred | Absent from this release by approved scope |

## Clean green design update, 7 October 2026

User approved the clean green workspace. Updated dashboard, editor, sign-in/landing and learner screens. The editor groups fields and pairs photos with their metadata; a title outside the sticky action bar avoids long-title overlap. Tablet authoring uses the full width. Narrow learners use a native checkpoint chooser with content before the map. No backend, authentication destinations or access rules changed.

Final checks: 55 app unit/UI tests passed, including two new direct-selection/navigation regressions. Lint, TypeScript and production build passed. The manual design detector returned no findings. Independent source review found the long-title sticky overlap and a figure-caption placement issue; both were corrected. Two hosted checks initially had an ambiguous test selector matching both the route button and map pin. Scoping the test to the route list resolved it; app behavior was unchanged.

Full hosted browser rerun: 17 passed, one intentional skip of the tablet scenario in the duplicate narrow project, zero failed. Coverage includes desktop/narrow navigation, native chooser, tablet width/no overflow, content before map, photos, attribution, denied GPS, map/photo failure, deep-link reload and signed-out author guard. Browser viewport inspection covered 1366px desktop, 768px tablet and 390px phone; this is not a new physical-device test. A temporary long fixture title was restored without saving. Existing author data was preserved.

Design deployment: https://a3d3b9f7.fyp-educational-tours.pages.dev, serving https://fyp-educational-tours.pages.dev. App bundle index-CryWyrqy.js, stylesheet index-CArvWOak.css. The stable-origin hosted editor visibly loaded the new app bundle, saved status and grouped layout. Screenshot: ignored .private/evidence/clean-green-editor.png. Viewport override reset. The existing large-bundle warning remains; no performance benchmark was run.

## Signed-in account label, 7 October 2026

Added a shared-header email label from the existing auth session. No additional profile request, auth scope or backend setting is introduced. The label updates on sign-in/account changes and disappears on sign-out. The new regression reproduced the missing indicator before implementation, then passed account A/account B/sign-out transitions.

Final checks: 56 app tests, lint, TypeScript and production build passed. Six affected hosted public-viewer checks passed, covering signed-out author redirects, public reload and missing links on desktop and narrow screens. The remaining map/photo suite was not rerun for this header-only update. Real signed-in Chrome sessions displayed the account label locally and on the hosted dashboard. Desktop and measured 390px phone layout inspected with no phone horizontal overflow; viewport reset. No new physical-device test.

Current deployment: https://2a6f9b73.fyp-educational-tours.pages.dev, serving the stable origin. App bundle index-DF1EfAw3.js, stylesheet index-CGKKZqEb.css. Live bundle verified in the DOM. Private screenshot: .private/evidence/account-label.png. Existing bundle-size warning remains.

## Broader colour palette, 7 October 2026

The user requested a less plain interface with colours beyond green. Added a navy shell, coral actions, amber dashboard/learning areas, blue location/reader areas, coral-tinted photo controls and Manrope Variable typography. Retained the current account label, authoring structure, real state labels and unrestricted learner flow. No backend, auth scope, service account, data or billing changes.

Final checks: 56 app tests passed; lint, TypeScript and production build passed. The single final design scan returned no findings. Eighteen explicit foreground/background checks passed their selected AA text or control threshold, including primary/hover, account/header, body/muted, draft/published, section labels, notices, field borders and focus indicators. This is not a complete WCAG audit.

First batched render inspection covered dashboard/editor/learner/landing on 1366px desktop and 390px phone, with a 768px learner overflow check. Blue/amber editor bands and long-content wrapping showed no horizontal overflow in the inspected phone screens. No new physical-device test. The final hosted rerun passed 17 browser checks; one duplicate narrow-project tablet scenario was intentionally skipped. Maps/photos, attribution, free checkpoint selection, denied GPS, injected map/photo failure and public/auth routes passed.

Current deployment: https://514eb07e.fyp-educational-tours.pages.dev, serving the stable origin. App index-B8SktKos.js and stylesheet index-D8zktqWo.css. The hosted dashboard loaded the new bundle and Manrope face; measured desktop overflow was false. A first evidence capture contained the loading state, so it was replaced after tour rows became visible. Final private screenshot: .private/evidence/colourful-dashboard.png. Viewport reset. Font package audit found zero known vulnerabilities; OFL text retained under public/licenses. Existing large-bundle warning remains, and no performance benchmark is claimed.

## Locreation branding: 10 October 2026

The website brand is Locreation, with tagline Turn places into experiences. Deployment https://b338855b.fyp-educational-tours.pages.dev is served at the existing stable origin https://fyp-educational-tours.pages.dev. App bundle index-BP-MhlxB.js; stylesheet index-D8zktqWo.css. The shared header covers dashboard/editor/viewer routes. The HTML title/description, home copy, sign-in screen, favicon, package metadata and current product documentation are renamed. Historical service identifiers and release records are retained.

- 56 existing app tests passed; ESLint, configuration presence validation and TypeScript/production build passed.
- Four selected hosted Chromium checks passed, covering signed-out author redirect/sign-in screen and the existing published photo/map fixture at desktop and 390px widths. The published tour loaded its photo, map, attribution and freely accessible checkpoints.
- Separate live home checks at 1440px and 390px passed for title, brand, tagline, exact current bundle, no horizontal overflow and zero page runtime errors. Favicon returned HTTP 200 with image/svg+xml and the expected SVG.
- Both home screenshots were visually inspected and are stored privately under .private/evidence/locreation-home-1440.png and locreation-home-390.png.
- A direct Node fetch used in the first favicon probe timed out before home checks ran. The same favicon was then verified through Chrome, which had already reached the live site successfully.
- This release did not exercise a fresh Google account sign-in or a physical phone. No backend/auth/data changes were made. The existing build size warning remains.

## Locreation website address: 10 October 2026

New primary origin https://locreation.pages.dev; production deployment 69be1148-6a1d-422d-8ec2-0ea29a87b375. Cloudflare reports deploy success. The previous origin remains available and uses the same database/publication IDs. Frontend bundles are unchanged from the branding release.

- The CORS regression first failed with origin_not_allowed for the new host, then passed after adding the exact HTTPS origin. Eleven Deno tests passed, including retained old/local origins, lookalike/HTTP rejection and origin-free response behavior.
- Both photo Edge Functions are ACTIVE at version 2. Six real OPTIONS probes passed: each accepts new and old origins with HTTP 204 and the exact Allow-Origin; each rejects an untrusted origin with HTTP 403 and no Allow-Origin.
- 56 app tests, lint, public configuration validation and TypeScript/production build passed. Existing bundle warning remains.
- The full new-origin hosted suite passed 17 checks with one intentional duplicate tablet skip. Desktop and narrow runs cover signed-out author routes, published text/photos/maps/attribution, reload, unknown links, direct final-checkpoint access, denied GPS, injected map/photo failures and responsive content order. No authored data was written by these checks.
- Supabase Site URL and exact callback were verified persisted after reloading settings. MapTiler saved the new hostname alongside old/local entries; actual new-origin map requests then passed the hosted checks. The new-origin Google flow reached the account chooser with redirect_to=https://locreation.pages.dev/auth/callback and the unchanged Supabase redirect_uri. Full Google login return is now verified: the user selected their author account, Chrome reached https://locreation.pages.dev/author, the signed-in account label and existing tours loaded, and the session/tour list survived a reload.
- This is browser viewport evidence, not a new physical-phone report, security penetration test or complete re-test of private authoring.

Four selected legacy-origin checks also passed: published text-tour reload and published photo/map/attribution/navigation at desktop and 390px. The new homepage was opened in Chrome, its Locreation title/header/tagline inspected, and its screenshot visually checked. Evidence: the chat workspace output/locreation-new-address.jpg. The user selected the Google account; the agent did not choose one or capture authentication credentials.

The first delayed Google completion returned bad_oauth_state with OAuth state has expired at the new Site URL. A fresh login request completed successfully. This check read the dashboard and reloaded the session without changing authored tours. Screenshot: chat workspace output/locreation-sign-in-verified.jpg. No new frontend deployment or configuration change was needed for the retry.

## Combined AI and matching implementation, 20 October 2026

Local fictional-data Chrome flows cover whole-generation review, edited selective Apply, preview state retention, unchanged checkpoints and no publication at 1440px and 390px. Those flows mock the provider and backend. Actual pinned OpenCV/WASM fixture checks separately exercise ORB, Hamming KNN and homography: a projective copy matches; unrelated/plain images do not. This is mechanics evidence, not real-location accuracy.

The matcher uses orb-v1: 1,000 features, ratio0.75, at least12 candidates/10 inliers, inlier fraction0.5, RANSAC3 pixels and10% coverage on both axes in both images. Degenerate/folded/singular geometry is rejected. Lookalikes, repeated patterns, lighting, viewpoint and texture remain limitations. Feedback never confirms location/attendance or gates access.

One combined desktop/mobile screenshot batch and the single UI detector found no flagged defects or horizontal overflow. Browser tests confirm local query handling, no query-photo upload/provider call, real-worker cancellation and unrestricted checkpoint navigation. Phone viewport emulation is not a physical-phone chooser test.

Hosted preflight compared all five original migration effects with the live catalog: four tables,33 columns,25 constraints,nine indexes,three policies and15 functions, including signatures, privileges and empty search paths. All bodies matched after CRLF/LF normalization. Live PostgreSQL17 versus local PGlite18 NOT NULL representation and platform default privileges were explicitly accounted for. Migration history was absent before release. A baseline backup containing13 tours,22 checkpoints,four publications andfive processed JPEGs passed hashes, a second source read and a local exact-value restore; hosted disaster restoration remains untested.

Release deployment IDs, final fresh test counts, live Gemini results, hosted overlapping RPC reports, advisors and remaining limitations must be recorded after the independent review and rollout. No live-AI or new physical-device success is implied by these local results.

## Combined release completed, 20 October 2026

Final fresh checks:117 app,33 database,27 server,10 backup/report and13 local Chromium tests pass. Each hosted origin passed19 full-suite checks with one intentional duplicate tablet skip. Live whole and selected-section Gemini generation, edited selective Apply, reload, ownership/anonymous/overlapping RPC checks, reference opt-in/out, publication isolation, old-payload preservation and stale signing passed. These counts supersede historical manual-only counts.

Final frontend deployments are ea8cd791 on Locreation and80ddf953 on the preserved old address. Generation includes the scoped-schema correction from9de4990. The shared fictional matching demo is https://locreation.pages.dev/t/5539d358-aec5-41a6-b6e4-8b5b8cf39daa.

The release evidence, corrections, advisor interpretation and limits are in combined-release-2026-10-20.md. The guide is trying-ai-and-photo-matching.md and the RM100 comparison is evaluation-ai-budget.md. The source branch remains feat/ai-authoring-photo-matching; no merge or push was performed. No billing is enabled. Physical-phone comparison and field accuracy remain unverified, as do participant-study provider/storage/access/retention arrangements.
