# Manual Educational-Tour Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Recommend inline execution for this tightly connected, modest prototype; the user selects the execution method before product implementation.

**Goal:** Deliver a hosted website where Google-authenticated authors manually create and publish educational tours and signed-out learners freely view the checkpoints using maps, photos and directions.

**Architecture:** Cloudflare Pages serves a React browser application. Supabase Auth, PostgreSQL functions and row-level security handle identity, owned drafts and atomic publication; two small Supabase Edge Functions validate photo uploads and issue authorised temporary image URLs. MapTiler supplies the guidance map independently of tour content.

**Tech Stack:** React, TypeScript, Vite, React Router, Supabase JS, PostgreSQL, Supabase Edge Functions/Deno, MapTiler SDK JS, Zod, Vitest/Testing Library, Playwright. Use a WASM image decoder supported by Supabase, not native Sharp in Edge Functions. Use plain CSS; no additional component library, state-management framework or separate application server.

**Spec:** [Approved design](../specs/2026-10-06-manual-tour-website-design.md), approved by the user on 6 October 2026.

**Repository:** `C:\Users\User\Downloads\Github\FinalYearProject`. Put application files at this repository root, not inside the earlier workspace's `platform/` or a second nested application directory. All paths below are relative to this repository.

**Plan status:** Approved and in execution. User resumed on 7 October 2026. Tasks 1 to 4 remain partial until hosted verification. Task 6 text-only checkpoint controls were advanced while hosting authentication was pending, and are locally live-tested. Photos/maps and Tasks 8 to 9 remain pending. See [implementation handover](../../continuation.md) and [verification](../../verification.md).

## Global constraints

- Google sign-in only initially.
- Learners require no account to view a published link.
- Learners may jump to any checkpoint and revisit checkpoints.
- Neither GPS, distance, location permission nor checkpoint order can deny access to published content.
- Saved edits remain private until Publish or Publish updates.
- A published tour retains its link when updated.
- Free services initially, without linking a payment card. Paid options may be explained but are not authorised.
- No AI assistance or checkpoint image matching in this release.
- The first release is a tour viewer with optional activity prompts. It does not collect answers, assess learning, verify visits or record learner completion.
- No privileged Supabase key or Google client secret may appear in the browser bundle.
- Maximum source image size: 10 MB, implemented as 10,000,000 bytes. Maximum five images per checkpoint. Source formats: JPEG, PNG, WebP.
- Existing files and user changes are preserved. The inspected repository contains `.gitattributes` and two pre-existing deleted 5 October planning files. Do not restore, stage or commit those deletions.
- Use a free `pages.dev` address. Do not purchase a domain, enable paid trials or create automated traffic to prevent inactivity pausing.
- No em dashes in product copy or documentation.
- Local checks do not establish hosted behaviour. Browser mobile emulation does not establish actual-phone behaviour.

## Review focus

1. Expired sign-in or an OAuth redirect failure must not lose an unfinished draft or leave the user in a redirect loop. Tests: Tasks 2 and 6.
2. A delayed save response or a stale second tab must not erase newer typing or replace newer saved content. Tests: Tasks 3 and 6.
3. Upload/publish failures must not expose draft photos, delete live photos or report unsuccessful work as saved. Tests: Tasks 4 and 5.
4. A pin at latitude/longitude zero, denied GPS, failed WebGL or an exhausted map quota must not hide checkpoint content. Tests: Task 7.
5. Publishing updates or unpublishing during a learner visit must not combine old text with newly signed, unrelated media. Tests: Tasks 4, 5 and 8.

## Environment and execution rules

Node and npm were discoverable during planning. Docker and the Supabase CLI were not discoverable on PATH; no installation was attempted. Do not make Docker a prerequisite. Pin the Supabase CLI as a development dependency when execution begins; use hosted service tests. Deno is needed for Edge Function checks; inspect for a bundled or available runtime before proposing installation.

Use PowerShell and `npm.cmd` on Windows. Resolve supported stable dependency versions at setup and commit lockfiles. Build commands below run at the repository root. Secrets go in ignored `.env.local`, `.env.hosted.local`, and `.private/`; provide names only in committed examples. Never print secret values, OAuth callback tokens or saved authenticated browser state.

User-owned setup is a real dependency: Cloudflare Free, Supabase Free, MapTiler Free, Google OAuth configuration and two usable Google accounts for verification. Assist through available tools, leaving human sign-in/consent to the user when necessary. If an existing free account has no project capacity, report it; do not remove older projects or enable billing. Do not create a new GitHub repository or push until a destination is agreed; use a direct Pages deployment for the first hosted proof if needed.

The requested directory is already a Git repository on `main`. No `origin` URL was configured when inspected during planning. Reuse this repository and its existing history; obtain the user's existing GitHub repository URL when remote deployment wiring is needed, rather than creating another repository.

Create feature commits after each task passes its available checks, staging only that task's paths. Include the task's new tests in that commit. Do not use `git add .` in this repository. Record blocked hosted checks explicitly; do not turn them into passing skips.

## File responsibilities

| Paths | Responsibility |
|---|---|
| `package.json`, `package-lock.json`, `index.html`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `.gitignore`, `.env.example`, `.env.hosted.example` | Build, configuration and ignored private state |
| `src/main.tsx`, `src/app/router.tsx`, `src/app/App.tsx`, `src/app/styles.css` | Application entry, routes, shell and responsive styles |
| `src/lib/config.ts`, `src/lib/supabase.ts`, `src/lib/errors.ts` | Public settings, shared Supabase client and displayed error mapping |
| `src/domain/tour.ts`, `src/domain/validation.ts` | Shared data contracts and input limits |
| `src/features/auth/{AuthProvider,SignInPage,AuthCallback,RequireAuthor}.tsx` | Google session lifecycle and author-route access |
| `src/features/tours/{api.ts,Dashboard.tsx}` | Owned tour listing and draft/publication operations |
| `src/features/editor/{TourEditor,CheckpointFields,CheckpointList,PhotoPicker,PreviewPage}.tsx`, `draft-state.ts`, `useDraft.ts` | Editing and private preview |
| `src/features/media/{prepare-image.ts,api.ts,PhotoGallery.tsx}` | Browser image preparation, uploads and expiring image display |
| `src/features/maps/{CheckpointMap.tsx,MapFallback.tsx,useLocation.ts}` | One reusable map instance, pin interactions and optional location display |
| `src/features/viewer/{TourView,PublicTourPage,CheckpointContent}.tsx` | Shared preview/public rendering and unrestricted navigation |
| `supabase/migrations/202610060001_core.sql` | Owned tables, schema constraints, RLS and draft functions |
| `supabase/migrations/202610060002_publication.sql` | Atomic publication, public projection and media authorisation |
| `supabase/migrations/202610060003_media.sql` | Private bucket and media reservation/finalisation operations |
| `supabase/functions/{media-upload,media-sign}/index.ts`, `_shared/{auth,http,image}.ts`, `deno.json`, `deno.lock`, `supabase/config.toml` | Server image validation and signing |
| `tests/{unit,ui,hosted,e2e}/`, `tests/fixtures/`, `vitest.config.ts`, `vitest.hosted.config.ts`, `playwright.config.ts` | Targeted automated checks, with live checks separated |
| `scripts/{check-config,capture-test-sessions,cleanup-test-fixtures,backup}.mjs` | Setup validation, private test sessions, scoped cleanup and backups |
| `public/{_headers,robots.txt}`, `docs/{setup,verification,operations}.md`, `README.md` | Deployment controls, evidence and handover |

Files are introduced by the task needing them. Do not scaffold unused future-feature modules.

## Shared contracts

Define these in Task 1, and generate database types after applying each migration. UUIDs are strings; `revision` values are positive integers; timestamps use ISO UTC strings. Convert database snake_case fields only in `src/features/tours/api.ts`.

```ts
type Coordinates = { lat: number; lng: number };
type PhotoRef = { assetId: string; role: 'location' | 'illustration'; description: string };
type Checkpoint = {
  id: string; title: string; coordinates: Coordinates | null;
  locationDescription: string; explanation: string;
  activityPrompt: string; photos: PhotoRef[];
};
type TourContent = { title: string; introduction: string; checkpoints: Checkpoint[] };
type TourDraft = { id: string; revision: number; content: TourContent; updatedAt: string };
type Publication = {
  shareId: string; revision: number; publishedAt: string; content: TourContent;
};
type TourSummary = {
  id: string; title: string; revision: number; updatedAt: string;
  shareId: string | null; publishedDraftRevision: number | null; isPublished: boolean;
};
type SignedMedia = { assetId: string; url: string; expiresAt: string };
```

The array order defines checkpoint order. Empty activityPrompt means no activity. Photo descriptions become alt text/captions; empty descriptions use a neutral title-based fallback, not generated educational claims.

Additional implementation limits: title 160 characters, introduction/locationDescription/activityPrompt 2,000, explanation 6,000, photo description 500, and 100 checkpoints per tour. Validate these in the database as well as the browser. Trim when evaluating required text; do not destroy paragraph formatting. Treat content as text, not HTML. Validate coordinate pairs, finite numbers, latitude -90..90 and longitude -180..180; zero is valid.

Database model: `tours(id, owner_id, title, introduction, revision, updated_at)`; `checkpoints(id, tour_id, position, title, latitude, longitude, location_description, explanation, activity_prompt, photos jsonb)`; `media_assets(id, owner_id, tour_id, object_key, status, content_type, byte_size, created_at)`; `publications(tour_id unique, share_id unique, revision, draft_revision, content jsonb, is_published, published_at)`. A deferrable unique constraint covers checkpoint position per tour. Publication content freezes text, ordering and photo references together.

Browser operations, all returning Promises: `listTours(): TourSummary[]`, `createTour(id: string): TourDraft`, `getDraft(id: string): TourDraft`, `saveDraft(id: string, expectedRevision: number, content: TourContent): TourDraft`, `publishTour(id: string, expectedRevision: number): Publication`, `unpublishTour(id: string): void`, `getPublicTour(shareId: string): Publication | null`.

Implement them over SQL functions `create_tour(p_id uuid)`, `save_tour(p_id uuid,p_expected_revision bigint,p_content jsonb)`, `publish_tour(p_id uuid,p_expected_revision bigint)`, `unpublish_tour(p_id uuid)`, `get_public_tour(p_share_id uuid)`. Owner read access can use RLS-protected tables; other data writes go through guarded functions. Grant public retrieval to anon/authenticated, author writes only to authenticated. Revoke default PUBLIC function execution, set an empty search_path on security-definer functions, qualify table names and derive identity from `auth.uid()`.

## Task 1: A deployable application with one shared content contract

**Files:** Create build/configuration files, `src/main.tsx`, `src/app/*`, `src/lib/config.ts`, `src/domain/*`, `public/*`, `tests/unit/validation.test.ts`, `tests/ui/viewer.test.tsx`, `src/features/viewer/{TourView,CheckpointContent}.tsx`, `tests/fixtures/demo-tour.json`, `scripts/check-config.mjs`, `docs/setup.md`.

**Interfaces:** Produces the shared types; `validateContent(content, mode: 'draft' | 'publish'): ValidationIssue[]` where each issue has `path` and `message`; `TourView({content, selectedCheckpointId, onSelect})`; `readConfig(): {supabaseUrl,publishableKey,maptilerKey}`. Consumes no previous application.

- [ ] Initialise package/build/test configuration and ignored-secret paths. Add scripts `dev`, `build`, `lint`, `typecheck`, `test`, `test:hosted`, `test:e2e`, `test:edge`, `check:config`, `backup`, and `deploy` with their actual commands. Test scripts fail if their required configuration is absent. Do not add a test merely to verify boilerplate.
- [ ] Add meaningful validation/rendering tests: empty draft accepted; empty publish rejected; one valid checkpoint accepted; zero coordinates accepted; partial/NaN/out-of-range coordinates rejected; 101 checkpoints rejected; selecting checkpoint 3 renders it without selecting 1; one checkpoint receives both Start and Finish. Example: `expect(validateContent(validContentAtZero, 'publish')).toEqual([])`.
- [ ] Run `npm.cmd test -- tests/unit/validation.test.ts tests/ui/viewer.test.tsx`. Confirm missing behaviour fails, then implement the types, validation and reusable viewer until these tests pass. Use an explicitly fictional fixture; it must not be a fallback data source when backend requests fail.
- [ ] Add routes `/`, `/sign-in`, `/auth/callback`, `/author`, `/author/tours/:tourId`, `/author/tours/:tourId/preview`, `/t/:shareId`. Only implemented routes render working screens; remaining routes show an honest incomplete state during development. Add noindex headers/robots rules, accessible focus styles and responsive foundations.
- [ ] Build and deploy the application shell to Pages Free using `npm.cmd run build` and `npx.cmd wrangler pages deploy dist --project-name <confirmed-project-name>`. Record the actual project name/URL in `docs/setup.md`; configure SPA deep-link handling and test refreshing `/t/<test-id>`. OAuth credentials are configured for that stable deployment origin in Task 2. Use manual Cloudflare sign-in as needed; no card.
- [ ] Run `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` and the targeted tests. Commit only Task 1 files as `chore: establish hosted tour application`.

## Task 2: Google sign-in on the hosted origin

**Files:** Create `src/lib/supabase.ts`, `src/features/auth/*`, `tests/ui/auth.test.tsx`, `scripts/capture-test-sessions.mjs`, `.env.hosted.example`; update router/setup/config checks.

**Interfaces:** Produces `useAuth(): {user: User | null, status: 'loading'|'signedOut'|'signedIn', signIn(): Promise<void>, signOut(): Promise<void>}`. Uses the sole shared Supabase client. `/auth/callback` exchanges the PKCE code exactly once; allow only internal return paths.

- [ ] Add tests for delayed initial session, cancelled Google login, failed code exchange, malicious external return URL, sign-out and direct entry to an author route. Assert unauthenticated users reach sign-in and public viewer access never triggers login. Run `npm.cmd test -- tests/ui/auth.test.tsx` and observe failures.
- [ ] Implement the provider, callback and route guard with Supabase's PKCE flow. Initialise one auth subscription and unsubscribe on teardown. Show recoverable errors and a retry action; strip auth parameters after handling; avoid redirect loops. Do not enable email/password or anonymous learner authentication.
- [ ] Configure user-owned Supabase Free and Google OAuth, using only openid/email/profile. Add the exact Supabase callback and Pages origin, with explicit local development redirects. Set audience/branding consistently with intended external users and verify basic sign-in without starting a Cloud billing trial. Browser code gets only public configuration; Google secret stays in Supabase.
- [ ] Deploy and verify real Google sign-in/sign-out and page refresh with two actual Google identities. Capture each authenticated app session into ignored `.private/author-a.json` and `.private/author-b.json` only for live testing; these are secrets, not fixtures. Use a headed browser for human login and never script passwords or bypass Google challenges.
- [ ] Record sign-in evidence and configuration names, not token values. Commit Task 2 files after tests/build pass as `feat: add Google author sign-in`. If human login/configuration is unavailable, keep that live verification pending and continue only independent local work.

## Task 3: Privately save and reload an owned tour

**Files:** Create `supabase/migrations/202610060001_core.sql`, `src/features/tours/*`, `src/features/editor/{TourEditor,CheckpointFields}.tsx`, `tests/hosted/{helpers,drafts.test}.ts`, `vitest.hosted.config.ts`, `src/lib/errors.ts`; update domain/setup.

**Interfaces:** Produces listTours/createTour/getDraft/saveDraft and their SQL contracts above. `createTour` uses a client-created UUID and returns the same owned draft on retry. `saveDraft` atomically replaces checkpoint rows at the expected revision and returns the incremented revision; failures leave every row unchanged.

- [ ] Write live service tests with the two private authenticated sessions: A creates/saves/reads; B and signed-out requests cannot read/change A's draft; direct table mutation cannot bypass revisions; malformed fields and duplicate checkpoint IDs fail; foreign media IDs fail; two concurrent saves of the same revision produce one success and one conflict. Assert the stored draft equals the winning complete payload, not a mixture.
- [ ] Run `npm.cmd run test:hosted -- tests/hosted/drafts.test.ts` against the dedicated free prototype project before migration, observing the expected missing schema/function failures. Missing service configuration is a setup error, not a passing test result.
- [ ] Implement the migration, with atomic ownership and revision checks and explicit grants. Store incomplete coordinates as a null pair. Reserve media table structure and photo-reference validation for Task 5; reject non-empty photo arrays until that validation is in place. Apply only these new-project migrations, never reset an existing project or run a broad destructive reset.
- [ ] Implement API wrappers, dashboard/Create tour and a minimal one-checkpoint editor with manual coordinate fields. Map service is not needed for this first proof. Display actual loading/empty/error states and retain form text on save failure. No learner table or approval state is added.
- [ ] Run the hosted tests until they pass; create only identifiable test-owned fixtures and track their IDs for scoped cleanup. Deploy and verify that a saved tour survives reload, sign-out/sign-in and viewing from the same author's other browser. Commit as `feat: save private author-owned tours`.

## Task 4: Publish a stable link and prove the first hosted workflow

**Files:** Create `supabase/migrations/202610060002_publication.sql`, `src/features/viewer/PublicTourPage.tsx`, `tests/hosted/publication.test.ts`, `tests/e2e/foundation.spec.ts`, `playwright.config.ts`, `docs/verification.md`; update tours API, editor, routes.

**Interfaces:** Produces publishTour/unpublishTour/getPublicTour and their SQL contracts. A first publish creates the share UUID; later publishes reuse it. Publication revision increases only for a changed/re-published state. Publishing an already-live unchanged draft returns the existing publication. `unpublishTour` is idempotent and serialises with publish on the same tour lock.

- [ ] Write tests for incomplete publication rejection, author B forbidden, stable share ID, unsigned public reading, inability to enumerate/read the raw publication table, stale revision rejection, unchanged retry, draft edits invisible publicly, and unpublish/republish. Example: `expect((await publishTour(id, newer.revision)).shareId).toBe(first.shareId)`.
- [ ] Run `npm.cmd run test:hosted -- tests/hosted/publication.test.ts`, observe failures, then implement publication transactions and the restricted public projection. Lock the parent tour for save/publish/unpublish. A failure never replaces the prior snapshot. Owner dashboard reads publication status through an owner-only projection, not a publicly listable table.
- [ ] Implement Publish/Publish updates/Unpublish and share-link copying. Block publication while there are unsaved edits. Render a not-available state for unpublished/unknown links and a distinct retry state for network/backend failure. Render plain text safely. Do not redirect learners to sign-in.
- [ ] Load and retain one complete Publication in the viewer until reload. Checkpoint selection is local and cannot refetch individual newer checkpoint content. Test updating/unpublishing while an older viewer remains open; old loaded text stays consistent and a new page sees the latest/withdrawn state.
- [ ] Deploy and run `npm.cmd run test:e2e -- tests/e2e/foundation.spec.ts` against the deployed site: real author session creates a tour, saves, publishes; a separate signed-out context opens the link and sees saved content. Check on a second physical device with the user as needed. Record actual evidence before advancing the full editor, and commit as `feat: publish tours through stable public links`.

**First hosted milestone:** A real Google author can save and publish; another browser/device can read the link. Stop adding dependent features if this service path fails. Diagnose the failing layer; do not replace live storage with browser-local persistence or call the milestone complete from mocks.

## Task 5: Private photo upload and authorised public display

**Files:** Create `supabase/migrations/202610060003_media.sql`, both Edge Functions and `_shared/*`, `supabase/{config.toml,functions/deno.json,functions/deno.lock}`, `src/features/media/*`, `src/features/editor/PhotoPicker.tsx`, `tests/unit/images.test.ts`, `tests/hosted/media.test.ts`, `supabase/functions/tests/media.test.ts`, image fixtures.

**Interfaces:** `prepareImage(file: File): Promise<Blob>`; `uploadPhoto(tourId: string, uploadId: string, image: Blob): Promise<{assetId:string}>`; `signPhotos(request: {mode:'author',tourId:string,assetIds:string[]} | {mode:'public',shareId:string,revision:number,assetIds:string[]}): Promise<SignedMedia[]>`. IDs are bounded to photos within the returned tour, at most 500 in a batch. URLs expire after 900 seconds. Object keys use opaque asset IDs, not email addresses or owner IDs. The response contains only assetId, url and expiresAt; a signed URL necessarily exposes its opaque object path.

- [ ] Add real fixtures/tests for valid JPEG/PNG/WebP, rotated JPEG with GPS metadata, truncated bytes, valid unsupported HEIC, SVG, false MIME/extensions, extreme dimensions and source size 10,000,001 bytes. Tests assert rejected input, correct visible orientation, bounded dimensions and absent EXIF/GPS after re-encoding. Run unit and Edge tests and observe missing behaviour.
- [ ] Implement browser decoding and preparation: check signature/format and source size; resize to a maximum 1,600-pixel long edge; output JPEG with a white background for transparency. Target quality 0.85 and reduce quality if needed to stay within a 2,000,000-byte transport cap. Preserve the user's selected original only in browser memory during processing; never persist it to Storage.
- [ ] Implement the upload Edge Function with actual session verification, a bounded request reader and server-side decode/re-encode using pinned `@imagemagick/magick-wasm`. Limit received images to 2,000,000 bytes and 2,560,000 pixels. Permit only JPEG/PNG/WebP decoder formats and one frame, preserve orientation, strip metadata and encode a final JPEG. Do not rely on MIME, browser validation or filename. Benchmark the real deployed path within Supabase's CPU/memory limits before completing the photo UI; resource failures must become retryable messages, not successful uploads.
- [ ] Use unique asset IDs/object keys with upsert disabled. Reserve each upload ID for the verified owner/tour in the database, finalise only after Storage succeeds, and make retries return an existing ready asset. A collision owned by another user is forbidden. Compensate failed finalisation by deleting only this operation's newly created object; preserve pending/failed records if compensation cannot complete. Only ready owned media can be referenced by a saved draft. Users cannot write/delete Storage objects directly.
- [ ] Implement signing: author mode verifies ownership; public mode verifies the current live share ID, requested publication revision and asset membership before issuing URLs. Never accept a supplied object key. A stale revision returns `publication_changed`, not URLs from a newer snapshot. Public/owner responses are `no-store`; the privileged Storage client stays server-only. Test direct API access to draft/foreign media and unpublish races. URLs already issued may work until expiry.
- [ ] Extend draft/save/publish validation for five photos per checkpoint, photo roles/descriptions and owned ready assets. Add upload progress/failure, retrying the same selected file, add/remove/role/caption editing and separate Save draft status. A successful upload alone is not a saved checkpoint. Replacing/removing a draft photo never removes an object still referenced by the live snapshot. Do not add automatic object deletion; document orphan reconciliation in Task 9.
- [ ] Run `npm.cmd test -- tests/unit/images.test.ts`, `npm.cmd run test:edge`, and `npm.cmd run test:hosted -- tests/hosted/media.test.ts`. Verify a real phone upload and readable processed photo, signing expiry, update, unpublish and quota/resource failure. Commit as `feat: add private checkpoint photos`.

## Task 6: Complete authoring and private preview

**Files:** Create `src/features/editor/{CheckpointList,PreviewPage}.tsx`, `src/features/editor/{draft-state,useDraft}.ts`, `tests/ui/editor.test.tsx`, `tests/unit/draft-state.test.ts`; update TourEditor/CheckpointFields, router and styles.

**Interfaces:** `useDraft(tourId): {draft, editedContent, dirty, state, updateContent, save, reload}` where `state` is loading/ready/saving/conflict/error. `updateContent(next: TourContent): void`, `save(): Promise<void>`, `reload(): Promise<void>`. Preview consumes editedContent and the shared TourView without making a public snapshot.

- [ ] Write reducer/UI tests for add/remove/reorder preserving checkpoint IDs, start/finish derivation, zero/one/many checkpoints, sixth-photo rejection, photo role/caption persistence and optional activity text. Add a delayed-save test: edits typed after the submitted payload remain dirty after its response; the returned revision becomes the next expected revision.
- [ ] Add tests for failure retaining the form, stale-revision conflict retaining recoverable input, internal navigation cancellation and expired auth recovery. Keep unsaved draft recovery in sessionStorage only for the author, keyed by user/tour/revision and cleared on explicit sign-out or successful save. It is recovery data, never the canonical draft or a substitute backend. Mark it unsaved when restored and require a revision check before saving.
- [ ] Run `npm.cmd test -- tests/unit/draft-state.test.ts tests/ui/editor.test.tsx` and observe failures; implement the reducer/hook, full ordered editor, up/down buttons and warning behaviour. Publish is disabled while save/upload work is pending or content is dirty. Use field-associated errors and visible status messages.
- [ ] Implement private preview using in-memory editor content, including uploaded ready photos through author signing. A directly opened preview route may load only the owner's saved draft; a non-owner never receives it. Returning to the editor preserves unsaved text. Verify no public snapshot is created as a preview side effect.
- [ ] Run these tests, typecheck and build; deploy and verify creating/reordering three checkpoints on desktop and a narrow phone layout. Commit as `feat: complete manual tour editor and preview`.

## Task 7: Guidance maps and optional location display

**Files:** Create `src/features/maps/*`, `tests/ui/maps.test.tsx`, `tests/e2e/map-guidance.spec.ts`; update author and viewer components/styles.

**Interfaces:** `CheckpointMap({checkpoints: Checkpoint[],selectedCheckpointId:string|null,mode:'author'|'viewer',onSelect:(id:string)=>void,onPositionChange?:(id:string,position:Coordinates)=>void})`; `useLocation(): {status,position:{coordinates:Coordinates,accuracy:number}|null,request:()=>void}`. Map failure never alters content availability.

- [ ] Add UI tests for pin/list selection agreement, start/finish marker labels, selecting checkpoint 3 first, coordinate zero and pin edit updating only the selected checkpoint. Test map module failure, WebGL unavailable and simulated provider 403/429/timeout while text navigation still works. Assert `getCurrentPosition` is never called before user action and no coordinates are sent to Supabase.
- [ ] Run `npm.cmd test -- tests/ui/maps.test.tsx` and observe failures. Implement a lazily loaded MapTiler SDK map with one instance per mounted screen, updated markers and proper teardown. Retain provider/OSM attribution. Restrict the browser-visible API key to the deployment/development origins through MapTiler controls; it is not a server secret.
- [ ] Add author click-to-place, marker dragging and numeric coordinate input. With no pins, show a neutral world view and request the author's first placement; do not invent a campus. Fit existing pins. Checkpoint order numbers indicate a suggested route; do not calculate a walking route or draw misleading connecting lines.
- [ ] Implement user-initiated location with an accuracy circle, permission/error messaging and no background tracking/storage. Use browser position solely for visual guidance. Keep the list/content outside the map error boundary so a failure cannot blank the tour.
- [ ] Deploy and run `npm.cmd run test:e2e -- tests/e2e/map-guidance.spec.ts`. Inspect provider map coverage around a user-chosen test site; simulate denied permission and blocked map requests. Repeated checkpoint selection must reuse the existing map rather than create a map session each time. Record actual-phone pin placement/GPS results separately. Commit as `feat: add unrestricted checkpoint guidance maps`.

## Task 8: Complete the hosted workflow and accessibility checks

**Files:** Create `tests/e2e/{author-viewer,publication-lifecycle,mobile-layout}.spec.ts`, `tests/hosted/concurrency.test.ts`; update relevant components and `docs/verification.md`.

**Interfaces:** Consumes the completed application and API contracts. Produces documented evidence for every acceptance check, identified by deployed build/commit, date, browser/device and pass/fail/pending.

- [ ] Write the complete flow using real hosted services and the private Google-author sessions: create three checkpoints with photos and pins, save, reload, preview, publish, view in a new signed-out context, jump directly to 3 and navigate backwards. Add a second author's attempted direct API access. Do not replace the database/map with mocks for the successful live path.
- [ ] Add publication-lifecycle checks: edit text/order/photo privately, verify unchanged live output, publish to the same link, preserve an already-open snapshot, reload to see the new one, unpublish and republish. Photo URL refresh is bounded: renew only for the matching current revision; show reload-needed on `publication_changed`, never merge fresh content into the old snapshot.
- [ ] Add two-connection live races for save/save, save/publish and publish/unpublish. Assert atomic snapshots, truthful conflict results and no partially applied checkpoints. Scope fixture cleanup to IDs generated by these tests. Run `npm.cmd run test:hosted -- tests/hosted/concurrency.test.ts`.
- [ ] Verify keyboard navigation, form labels/error association, focus after checkpoint changes, image descriptions, visible attribution, wrapping long titles/URLs and no horizontal overflow at 390px and 1440px. Check clipboard failure has a selectable link fallback. Use targeted UI/browser assertions for behaviours; do not create screenshot tests for every CSS declaration.
- [ ] Run `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run test:edge`, `npm.cmd run test:hosted`, `npm.cmd run build`, and `npm.cmd run test:e2e` against the deployed final build. Inspect the built browser assets for absence of privileged keys. Fix relevant failures and repeat affected checks; rerun the full suite only after changes justify it.
- [ ] Perform actual-phone Google login, photo upload, map interaction and signed-out public viewing, with user assistance where needed. State exactly what was exercised. Commit verified fixes/evidence as `test: verify hosted author-to-viewer workflow`. Do not mark physical-device checks passed from emulation.

## Task 9: Operable handover and final release check

**Files:** Create `README.md`, `docs/operations.md`, `scripts/{cleanup-test-fixtures,backup}.mjs`; finish setup/verification documents and committed environment examples.

**Interfaces:** `npm.cmd run backup -- --output <local-directory>` exports database content and all ready media with a manifest; the destination is local and ignored. It does not export OAuth secrets, session tokens or Supabase service credentials. `cleanup-test-fixtures.mjs --manifest <private-manifest>` deletes only fixtures explicitly recorded during this run, never arbitrary account data.

- [ ] Document exact setup/deploy commands, environment variable names, Google/Pages redirect configuration, how to check provider limits, free-project resume instructions and how to redeploy. Include the actual deployed URL and required attribution. Do not store a service key or real authenticated test state in docs.
- [ ] Implement backup with read-only source access and a manifest containing database schema version, record counts, media paths and hashes. Verify a small test backup's counts/hashes against the source. Document restore into a separate empty development project; do not claim full auth/account recovery or a tested restore unless actually exercised. Backups must cover photos as well as database records.
- [ ] Implement/verify manifest-scoped test cleanup in dry-run mode first, rejecting IDs not marked as this run's test fixtures. Document manual review of failed/pending uploads and unreferenced media: check both draft and current published references before deleting any object. Never bulk-delete a bucket to recover space.
- [ ] Document the routine before a demonstration: confirm Supabase active, check quotas, open the public link signed out, verify Google login and take a backup. No keep-alive automation. If live data is unavailable, display an honest error; never substitute sample data.
- [ ] Finish the acceptance matrix with links to evidence and remaining limitations. Run one final smoke check of Google login, create/save/publish/update and signed-out viewing on the final deployed build. Commit only handover files as `docs: hand over hosted tour prototype`. Report hosted URL, executed checks, pending user-dependent checks and ongoing free-tier limits.

## Acceptance coverage

| Approved requirement | Implementing tasks |
|---|---|
| Fresh repository; existing work preserved; no card | 1, all setup tasks, 9 |
| Multiple Google authors; private ownership | 2, 3, 5, 8 |
| Tour/checkpoint text, optional activities/photos | 1, 3, 5, 6 |
| Author pins, descriptions and suggested order | 3, 6, 7 |
| Free checkpoint access; no learner account | 1, 4, 7, 8 |
| Start/finish; one-checkpoint case | 1, 6, 7 |
| Private draft and preview; stable public updates | 3, 4, 6, 8 |
| Atomic publication and stale-edit protection | 3, 4, 6, 8 |
| Private media, metadata stripping and protected live photos | 5, 8, 9 |
| GPS/map errors cannot block content | 7, 8 |
| Unpublish, noindex and consistent loaded snapshot | 1, 4, 5, 8 |
| Desktop/mobile and actual-phone evidence | 5, 6, 7, 8 |
| Hosted delivery, backups and operational handover | 1, 2, 4, 8, 9 |

## Self-review completed during planning

- All approved design sections map to tasks above; the new repository path supersedes the earlier `tour-web/` placement.
- Exact shared contracts and SQL function names are declared before dependent tasks; publication revision and draft revision are distinguished.
- Failure scenarios in Review focus are assigned to tests, including real service permissions and races.
- No product code has been written. Example assertions describe intended tests, not executed results.
- User-controlled service setup and real Google/phone verification are explicit dependencies, not assumed successes.
- The implementation plan stays within the viewer scope; no learner-response, research or AI subsystem has been added.

## Technical references checked during planning

- Supabase image manipulation: https://supabase.com/docs/guides/functions/examples/image-manipulation
- Edge Function resource limits: https://supabase.com/docs/guides/functions/limits
- Database function permissions: https://supabase.com/docs/guides/database/functions
- Google sign-in and callback setup: https://supabase.com/docs/guides/auth/social-login/auth-google
- Cloudflare Pages routing: https://developers.cloudflare.com/pages/configuration/serving-pages/
- MapTiler SDK: https://docs.maptiler.com/sdk-js/api/

Provider setup details should be checked again when executing them. This plan records no successful live setup or deployment.
