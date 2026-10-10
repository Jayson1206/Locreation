# Implementation handover: 7 October 2026

The manual prototype is hosted at https://fyp-educational-tours.pages.dev. Google authors can create tours/checkpoints, upload photos, place map pins, save, privately preview and publish stable learner links. Every checkpoint stays available without GPS or order restrictions. AI assistance and image matching are outside this release.

Work location: C:\Users\User\Downloads\Github\FinalYearProject, branch feat/manual-tour-website. Preserve user commit 6f66ca4 and the separate old Fieldnotes repo. No remote/push/PR exists. No card, billing or paid trial was enabled.

## Services

- Cloudflare Free Pages fyp-educational-tours; account d581435d0ddfdebd2694583b1007d369. Authorized Wrangler direct uploads.
- Supabase uxyejxmhhtwalfhqzuac, Seoul. Google-only auth, private tour-photos, production upload-photo/sign-photos. Temporary media-spike deleted.
- Google project solid-pact-510815-p1, FYP Educational Tours, client FYP Tours Web. User entered its secret directly into Supabase; never collect it in chat/repo.
- Hosted Site URL/callback use fyp-educational-tours.pages.dev; approved localhost/127.0.0.1:5173 callbacks remain.
- MapTiler Free key FYP Educational Tours, restricted to hosted origin/localhost/127.0.0.1. Direct MapLibre 6.4.1 uses API requests; preserve attribution/logo.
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
