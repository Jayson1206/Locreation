# Implementation handover: updated 19 October 2026

Locreation is hosted at https://locreation.pages.dev. The previous https://fyp-educational-tours.pages.dev address remains online for existing shared links. Google authors can create tours/checkpoints, upload photos, place map pins, save, privately preview and publish stable learner links. Every checkpoint stays available without GPS or order restrictions. AI assistance and image matching are outside this release.

Work location: C:\Users\User\Downloads\Github\FinalYearProject, branch feat/manual-tour-website. Preserve user commit 6f66ca4 and the separate old Fieldnotes repo. No remote/push/PR exists. No card, billing or paid trial was enabled.

## Services

- Cloudflare Free Pages locreation, with fyp-educational-tours retained; account d581435d0ddfdebd2694583b1007d369. Authorized Wrangler direct uploads.
- Supabase uxyejxmhhtwalfhqzuac, Seoul. Google-only auth, private tour-photos, production upload-photo/sign-photos. Temporary media-spike deleted.
- Google project solid-pact-510815-p1, FYP Educational Tours, client FYP Tours Web. User entered its secret directly into Supabase; never collect it in chat/repo.
- Hosted Site URL is https://locreation.pages.dev. Its exact /auth/callback is allowed alongside the old hosted callback and the approved localhost/127.0.0.1:5173 callbacks.
- MapTiler Free key FYP Educational Tours, restricted to locreation.pages.dev, fyp-educational-tours.pages.dev, localhost and 127.0.0.1. Direct MapLibre 6.4.1 uses API requests; preserve attribution/logo.
- Ignored .env.local contains browser-public configuration only; auth sessions stay outside tracked source.

All five migrations are applied. Migration history is absent after initial manual SQL: verify/repair before db push. Do not reset live data. Migration005 uses PT409 logical conflicts; custom 40001 caused request timeouts.

## Evidence and artifacts

53 app, eight PGlite, ten Deno, six report-validator and 14 hosted Chromium checks passed, plus lint/typecheck/build and audit 0. See verification.md for precise boundaries.

Hosted create/save/reload/preview/photo/map/publication lifecycle passed. Second real Google account cannot access foreign drafts or media. Real overlapping HTTP checks passed. User reported phone viewing and phone-author GPS/pin/photo; phone save/reload/publish was not explicitly reported.

Verified private application backup .private/backups/2026-10-07-release: ten tours, 24 checkpoints, five publications, three media rows/JPEGs. Source consistency, independent sample hash and local reconstruction passed; hosted Auth/Storage restore not exercised. Authored coordinates/content make this private.

Safe reports .private/foreign-report.json and .private/concurrency-report.json. tests/hosted contains the temporary verification page source; it is omitted from the final deployment. test:hosted validates reports, rather than executing new requests.

Keep public smoke fixtures and the user's phone-authored tour/photos. The user authorized deletion of the latest three text-only race fixtures, and cleanup completed. All other backed-up tours and all photo records remain. The cleanup tool verifies exact run/title/UUID and refuses media/renamed tours. Failed backups have no complete manifest.

## Future work

The manual prototype is ready to use. No wake, monitor, keep-alive or recurring work is scheduled. Inspect current git status/docs before changes. Agree a separate scope before AI or image matching. Read operations.md before demonstrations, migration synchronization, cleanup or restore. Free quota/inactivity and large browser bundles remain practical limits.

Final deployed artifact: 9290b55f, app bundle index-DfRhvQ7f.js. All14 hosted checks passed after removing the temporary harness. Built credential-value scan clean; upload-photo/sign-photos are the only active functions. Map layout visually checked at measured390px and desktop, pins clear controls. Viewport reset. Authorized cleanup removed only those three text-only race fixtures; seven backed-up tours and all three photo records remain.

## Latest design release

The user approved and received the clean green workspace on 7 October 2026. Current deployment a3d3b9f7 supersedes 9290b55f; app bundle index-CryWyrqy.js and stylesheet index-CArvWOak.css. Dashboard, editor and learner layouts are updated. Tablet/phone readers use a native checkpoint chooser with content before the map. Author fields are grouped, photos paired with metadata, actual save/publication states retained, and long titles excluded from the sticky toolbar.

Verification: 55 app tests, lint/typecheck/build and 17 hosted desktop/narrow/tablet browser checks passed. One duplicate tablet run is intentionally skipped. Design detector clean; independent source findings resolved. No new physical-phone report, backend change, auth setting, data cleanup or paid service occurred. All checkpoints remain accessible. See DESIGN.md and verification.md. No scheduled follow-up is active.

## Current account-label release

On 7 October 2026, the user requested a visible account identity. Shared header now shows "Signed in as" plus the current session email, including a full-width phone row. It follows auth changes and clears on sign-out. No backend/auth setting or scope changed.

Current deployment 2a6f9b73 supersedes a3d3b9f7; app index-DF1EfAw3.js and stylesheet index-CGKKZqEb.css. Verification: 56 app tests, lint/typecheck/build and six affected hosted desktop/narrow public-viewer checks passed. Actual signed-in hosted label and phone viewport verified. No new physical-phone report or data changes.

## Current broader-palette release

The user's latest direction is a less plain website with colours beyond green. The interface now combines navy, coral, blue and amber, with green retained for publication/save states. Uses self-hosted Manrope Variable; OFL text is included in public/licenses/Manrope-OFL.txt. Existing account display, authoring and learner flow remain intact.

Current deployment 514eb07e supersedes 2a6f9b73; app index-B8SktKos.js and stylesheet index-D8zktqWo.css. Verification: 56 app tests, lint/typecheck/build, one design scan, 18 selected colour-contrast pairs and 17 hosted browser checks passed. One duplicate tablet scenario skipped. Desktop/phone visuals and 768px learner overflow checked; no new physical-phone report or performance benchmark. No backend/auth/data/billing changes. See DESIGN.md and verification.md.

## Current Locreation branding release

On 10 October 2026, the user selected Locreation (location + creation) and requested the rename. The shared header, home page, sign-in page, HTML title/description and frontend package now use Locreation. Tagline: Turn places into experiences. A matching route-symbol SVG favicon is included.

Current deployment b338855b supersedes 514eb07e; app index-BP-MhlxB.js and stylesheet index-D8zktqWo.css. The stable website remains https://fyp-educational-tours.pages.dev so existing tour links and configured authentication/map origins keep working. Existing provider project/client/key names are historical service identifiers, not the website brand. No backend, OAuth configuration, authored data, billing, or feature scope changed.

Verification: 56 existing app tests, lint, public configuration validation and production build passed. Four hosted browser checks passed: sign-in screen and published photo/map tour at desktop and 390px widths. Additional live home checks passed at 1440px/390px, confirming the header, tagline, tab title, new app bundle, no horizontal overflow and no page runtime errors; favicon returned SVG with HTTP 200. Both home screenshots were visually inspected. Private evidence: .private/evidence/locreation-home-1440.png and locreation-home-390.png. No new Google account login or physical-phone test was performed. The existing large-bundle warning remains.

## Locreation address release: 10 October 2026

Primary website: https://locreation.pages.dev, Pages project locreation. Production deployment 69be1148-6a1d-422d-8ec2-0ea29a87b375, app index-BP-MhlxB.js and stylesheet index-D8zktqWo.css. The old Pages project remains online at branding deployment b338855b. Both websites use the existing Supabase data and publication IDs. The deployment script targets the new project explicitly. New share links use the current browser origin.

The user approved and the browser saved the new Supabase Site URL, exact callback and MapTiler host while retaining old/local entries. Photo-function CORS adds the exact new HTTPS origin, with lookalike origins denied. Both Edge Functions are deployed at version 2; their explicit authorization and verify_jwt=false configuration are unchanged. No database, authored content, Google OAuth client, billing or feature changes.

Wrangler repeatedly timed out connecting to Cloudflare, while native curl reached the same API. The deployment therefore used the documented Pages direct-upload API with existing Wrangler authentication, kept in memory and passed through curl stdin. Thirteen assets and the existing _headers were uploaded; production deployment status is success. No TLS or computer network protections were changed. The one-off transport helpers and public asset payloads remain ignored under .private; they contain no saved credentials.

Verification: 56 app tests, 11 Deno Edge tests, lint/config/build and 17 hosted desktop/narrow/tablet checks passed. One duplicate tablet scenario was intentionally skipped. Maps, published photos, public reload, unrestricted checkpoint selection, denied GPS and injected map/photo failures passed at the new address. The new-origin Google flow reached the account chooser with the exact new callback. Full Google login return is now verified: the user selected their author account, Chrome reached https://locreation.pages.dev/author, the signed-in account label and existing tours loaded, and the session/tour list survived a reload. No physical-phone test or authored-data write was performed for this address change.

Four selected legacy-origin checks also passed: published text-tour reload and published photo/map/attribution/navigation at desktop and 390px. The new homepage was opened in Chrome, its Locreation title/header/tagline inspected, and its screenshot visually checked. Evidence: the chat workspace output/locreation-new-address.jpg. The user selected the Google account; the agent did not choose one or capture authentication credentials.

The first delayed Google completion returned bad_oauth_state with OAuth state has expired at the new Site URL. A fresh login request completed successfully. This check read the dashboard and reloaded the session without changing authored tours. Screenshot: chat workspace output/locreation-sign-in-verified.jpg. No new frontend deployment or configuration change was needed for the retry.

## Next feature round: 19 October 2026

The hosted release above is still the manual baseline. No AI or matcher product code, new migrations, API credentials or deployment were added during this design round. The user now wants whole-experience AI authoring and optional experimental checkpoint matching built together. Image-matching field tests can follow when the user is free; they are not a gate to building the optional workflow. This supersedes the initial research recommendation to test matching first and generate one checkpoint at a time.

Gemini Free is approved only for the user's own non-sensitive development testing. No participant-study provider/storage/retention decision, billing, card or unrestricted public AI access is implied. No Gemini key has been configured.

The combined written design is [AI authoring and photo matching](superpowers/specs/2026-10-19-ai-authoring-and-photo-matching-design.md), approved by the user on 19 October 2026. The [AI implementation plan](superpowers/plans/2026-10-19-ai-authoring-implementation.md) and [matching implementation plan](superpowers/plans/2026-10-19-checkpoint-photo-matching-implementation.md) are written and pending user review/method selection before product implementation. It includes whole-experience proposals with explicit review/Apply, separate private source context, default-preserved checkpoints/pins/photos/order/endpoints, an initial proposed ten-checkpoint AI bound, and ORB-only browser-local matching with no learner query-photo upload. AI photo context and matching reference choices are separate. Preserve both active shared-link addresses when adding the new photo flag; the old frontend's strict parser needs a compatible reader rollout first.

The user allows up to RM100 total for planning evaluation AI usage. This does not authorize adding a payment card, enabling billing or changing the study provider. Free Gemini is not categorically barred from evaluation: fixed non-personal task materials may be viable under the protocol, while unrestricted participant submissions require a different data-flow assessment. Current API research is a cost/privacy comparison, not ethics approval.

## Active combined feature implementation, 20 October 2026

Branch feat/ai-authoring-photo-matching contains the approved manual-preserving AI review and optional on-device comparison. AI tasks1-5 and matching tasks1-4 are implemented. Local mocked browser and actual-WASM checks pass. The user's replacement GEMINI_API_KEY is saved directly in Supabase; its value is never needed locally. Their own author UUID is verified and adulthood confirmed. Billing remains disabled.

Before declaring release: finish the fresh whole-branch review, repair only proven baseline history, apply the AI forward migration, deploy generation with access disabled, deploy both compatible readers with matching false, apply the matching migration, enable matching on both origins, run controlled whole/scoped Gemini calls and hosted ownership/concurrency checks, then record actual evidence. Never rerun completed implementation tasks because these release steps remain.

Physical-phone photo comparison and a real-location accuracy dataset are still unverified. Field checklist: same checkpoint from changed light/angle/distance; unrelated places; visually similar signs/facades; blank/blurry input; cancelled/unsupported attempts. Record similarities/unconfirmed/error separately and keep every checkpoint available. Do not claim calibrated accuracy or study readiness.

## Combined release completed, 20 October 2026

Final fresh checks:117 app,33 database,27 server,10 backup/report and13 local Chromium tests pass. Each hosted origin passed19 full-suite checks with one intentional duplicate tablet skip. Live whole and selected-section Gemini generation, edited selective Apply, reload, ownership/anonymous/overlapping RPC checks, reference opt-in/out, publication isolation, old-payload preservation and stale signing passed. These counts supersede historical manual-only counts.

Final frontend deployments are ea8cd791 on Locreation and80ddf953 on the preserved old address. Generation includes the scoped-schema correction from9de4990. The shared fictional matching demo is https://locreation.pages.dev/t/5539d358-aec5-41a6-b6e4-8b5b8cf39daa.

The release evidence, corrections, advisor interpretation and limits are in combined-release-2026-10-20.md. The guide is trying-ai-and-photo-matching.md and the RM100 comparison is evaluation-ai-budget.md. The source branch remains feat/ai-authoring-photo-matching; no merge or push was performed. No billing is enabled. Physical-phone comparison and field accuracy remain unverified, as do participant-study provider/storage/access/retention arrangements.

## Interview journey release completed,15 November2026

Branch feat/interview-journeys contains the learner introduction, checkpoint content reveals, manual fallback, visit persistence, navigation focus and grouped author/AI review. The live source is5be7faf, deployed as9c248540 at Locreation and12d629df at the retained address. The verified release record is [interview-journeys-release-2026-11-15.md](interview-journeys-release-2026-11-15.md).

The three-stop Nottingham Malaysia campus example is a saved private draft at https://locreation.pages.dev/author/tours/58cb59f5-efcb-4e89-9b62-15452bd8574d. It needs the author's photos, exact pins and Blue/Red entrance confirmation before publication. Photos and points have not been invented. Physical-phone matching and field accuracy remain pending; participant-study data arrangements are unchanged. No new backend/schema/billing configuration was required.
