# Fresh Educational-Tour Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans for native execution or superpowers:subagent-driven-development if the user chooses that method. Complete tasks in order. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a fresh hosted manual educational-tour prototype that an author can publish and a separate learner can complete on a phone.

**Architecture:** One Next.js application uses Supabase Auth, PostgreSQL and private Storage. Focused server operations manage saved drafts, frozen publications and private participation records. Four tables and narrow transaction functions implement the important state changes without an operation-receipt framework.

**Tech Stack:** Node.js 24, Next.js 16 App Router, React, TypeScript, plain responsive CSS, Supabase JS/SSR, Zod, Sharp, Vitest, React Testing Library and Playwright. Install supported versions and retain the resulting lockfile.

**Spec:** docs/superpowers/specs/2026-10-05-fresh-educational-tour-prototype-design.md

## Global Constraints

- Build new source directly in C:/Users/User/Downloads/Github/FinalYearProject. Preserve its initial Git files. Copy no Tour Studio source, interface, migrations or credentials.
- The first milestone is manual authoring, photo upload, explicit review, stable publication and saved learner completion through an internet link.
- Supabase supplies shared persistence; do not substitute a browser-only backend when configuration is absent.
- Secret keys remain server-only; configuration files containing credentials are ignored by Git.
- Manual checkpoint access does not claim image verification or hide already-public publication content.
- Existing publications retain their content and photographs after later draft edits.
- Completed participation is read-only. Learner recovery is limited to the same retained browser identity.
- Server uploads are limited to 4 MiB and actual image decoding must validate JPEG, PNG or WebP before storage.
- Example content is labelled demonstration content; the campus topic remains provisional.
- Hosted, browser-emulated and physical-device evidence must be reported separately.
- AI suggestions, landmark matching and research-management features are later milestones.

## Review Focus

- An author edits again while a save or publication is pending: preserve newer input and reject an obsolete draft revision.
- An author follows a learner link while signed in: preserve that account and never replace it with an anonymous identity.
- A phone supplies a large camera photograph: prepare it before the bounded server upload, show unsupported-format errors, and retain the previous photo if replacement fails.
- A learner's final answer save overlaps completion: complete only after all saved answers exist, and allow no write after completion.
- A published tour is reloaded after its draft and photos change: retain its frozen content, photo access and recoverable link.

## Learning-Paced Execution

The user requested step-by-step development on 5 October 2026 so they can learn along the way. The tasks below are a roadmap, not authorization to build the whole platform in one session. Work through one small, inspectable increment at a time in this chat.

For each increment:

1. Explain its purpose and the concepts needed for it in plain language.
2. Make only the changes for that increment.
3. Show the relevant files and explain how they fit together.
4. Run the appropriate check and give the user a short exercise or manual check.
5. Report what works and any limitation. Pause for the user's questions and readiness before starting the next increment.

Teaching sequence:

1. Project setup: create the fresh Next.js/TypeScript application and run a simple homepage locally. Explain Next.js, React, TypeScript and the basic folder structure. This is the first implementation increment only.
2. Shared backend connection: introduce Supabase, privately configure the project connection and verify it. Explain why shared data is needed for a laptop-to-phone workflow.
3. Author identity: implement sign-in and the owned tour list. Explain authentication and ownership.
4. First saved tour: create, edit, save and reload a small tour draft. Explain browser/server/database flow before adding checkpoint complexity.
5. Checkpoints and photographs: add context fields, checkpoint ordering and photo upload in separate inspectable increments if needed.
6. Review and publication: approve saved content, create a stable learner link and verify later draft edits leave that version unchanged.
7. Learner participation: add manual checkpoint access, saved answers, resume and completion in separate increments.
8. Internet deployment: publish the working app, configure its real origin and verify the shared phone workflow.

The approved final prototype requirements and verification rules still apply. An early setup step is not a completed prototype. Do not add features from later increments while teaching the current one. Existing task tests and interface definitions guide implementation as their corresponding increments are reached.

## Shared Types and Boundaries

Define these in src/domain/tour.ts. Use UUID strings for entity/checkpoint IDs and ISO timestamp strings for times.

- `Checkpoint`: id, name, locationInstructions, photoId (string or null), observations, facts, objective, explanation, question.
- `TourContent`: title, audience, intentions, checkpoints (ordered Checkpoint array).
- `TourDraft`: id, content, revision, updatedAt.
- `Publication`: id, tourId, sourceRevision, publishedAt, content. Its ID is the unguessable URL share ID.
- `Participation`: id, publicationId, openedIds, answers (Record<string,string>), status ('active' or 'completed'), startedAt, completedAt (string or null).
- `Photo`: id, width, height. Author/publication photo URLs are delivered separately and are not persisted inside content.

Drafts may contain incomplete fields. Bound titles/checkpoint names to 120 characters; other text and answers to 4,000 characters; checkpoint count to 12. Publishing requires at least one checkpoint, a title/audience/intentions, and a name, location instruction, owned photo, objective, explanation and question at every checkpoint. Observations and supplied facts may be empty. IDs must be unique within a tour. Use consistent trimming and validation in application and database boundaries.

Keep domain validation independent of Next.js. Return expected service failures as `{ error: { code, message } }`; success is `{ data: T }`. Never return raw provider errors or secrets. Dynamic author/learner routes and authenticated responses must not enter shared caches.

### Task 1: Shared Backend, Author Accounts and Tour List

**Files:** Create package/configuration files, .gitignore, .env.example, README.md, src/app/{layout.tsx,page.tsx,globals.css}, src/app/(auth)/{sign-in,sign-up}/page.tsx, src/app/auth/confirm/route.ts, src/app/author/page.tsx, src/lib/supabase/{browser,server,admin}.ts, src/proxy.ts, src/server/identity.ts, src/domain/tour.ts, src/features/authoring/service.ts, src/app/api/tours/route.ts, supabase/migrations/001_core.sql, scripts/{prepare-sql,check-configuration}.mjs and tests/unit/{identity,configuration}.test.ts.

**Interfaces:** `requireAuthor(): Promise<{id:string}>` verifies the current non-anonymous account. `ensureParticipant(): Promise<{id:string}>` reuses a verified identity or starts anonymous authentication. `listTours(): Promise<TourDraft[]>` returns owned drafts. `createTour(): Promise<TourDraft>` invokes the authenticated `create_tour()` function.

- [ ] Write failing identity/configuration tests: anonymous users cannot author; existing author identity survives ensureParticipant; missing configuration fails clearly; reject dashboard URLs where a project API URL is required. Run the focused Vitest tests and observe failures.
- [ ] Scaffold the fresh application and Supabase clients using the official cookie/verified-auth integration. Implement sign-up, confirmation callback, sign-in, sign-out and owned-tour list/create behavior. Add the shared type definitions.
- [ ] Create tours, photos, publications and participations tables with foreign keys, publication revision uniqueness and participant/publication uniqueness. Enable ownership policies. Client roles cannot directly mutate publication or participation state. Only server-authorized photo registration may insert photo metadata. The create_tour function derives the registered author from verified database authentication.
- [ ] Generate a combined setup.sql from the migration files; do not reset a database. Configuration checking distinguishes a missing schema from missing or unreachable connection details without printing credentials. Document where the user privately supplies the project URL, publishable key and server secret.
- [ ] Run focused tests, lint, TypeScript and the production build. Commit the account/list deliverable. When a user-controlled development project is available, apply the schema and verify real author sign-in plus anonymous-author denial; record pending hosted evidence accurately otherwise.

### Task 2: Checkpoint Authoring and Photos

**Files:** Create src/features/authoring/{TourEditor,CheckpointForm,PhotoInput}.tsx, src/features/authoring/service.ts, src/domain/validation.ts, src/app/author/tours/[id]/page.tsx, src/app/api/tours/[id]/route.ts, src/app/api/photos/route.ts, src/app/api/photos/[id]/route.ts, src/features/photos/{prepare,validate,service}.ts, supabase/migrations/002_drafts.sql and tests/{unit/validation.test.ts,unit/photo.test.ts,ui/editor.test.tsx}.

**Interfaces:** `readTour(id:string): Promise<TourDraft>`; `saveTour(id:string, expectedRevision:number, content:TourContent): Promise<TourDraft>`; `preparePhoto(file:File): Promise<Blob>`; `uploadPhoto(blob:Blob): Promise<Photo>`; `photoUrl(photoId:string, publicationId?:string): Promise<string>`. `save_tour(id, expected_revision, content)` locks and validates the owned draft before incrementing its revision.

- [ ] Write failing validation/UI tests for incomplete saved drafts, duplicate IDs, text/checkpoint bounds, add/reorder/remove, failed-save input retention, conflicting revisions and edits made while save is pending. Observe focused failures.
- [ ] Implement explicit draft saves and the responsive checkpoint/context editor. Capture input generations so late save responses cannot overwrite newer input. Display clear state feedback and guard unsaved navigation. Associate validation errors with fields.
- [ ] Write actual image-decoding tests using generated JPEG/PNG/WebP data, corrupt bytes and an oversized body. Assert rejected uploads cause no Storage write. Write a replacement-failure test retaining the saved photo reference.
- [ ] Prepare large camera images in the browser with a longest edge of 1,600 pixels and send multipart binary data, not JSON/base64. Then validate a maximum 4 MiB payload on the server. Limit decoded images to 24 million pixels and re-encode to WebP. Upload to immutable unique keys in a private bucket; register metadata only for the verified author. Return short-lived authorized photo URLs. Explain unsupported phone formats in the UI.
- [ ] Run the authoring/photo tests and static checks. Verify a hosted saved draft and photo survive reload and a second-device author login when credentials are available. Commit.

### Task 3: Explicit Review and Stable Publications

**Files:** Create src/features/publication/{ReviewPanel,PublicationLinks}.tsx, src/features/publication/service.ts, src/app/author/tours/[id]/review/page.tsx, src/app/api/tours/[id]/publications/route.ts, src/app/api/publications/[shareId]/route.ts, supabase/migrations/003_publications.sql and tests/{unit/publication-validation.test.ts,ui/review.test.tsx,hosted/publication.test.ts}.

**Interfaces:** `publishTour(id:string, expectedRevision:number, reviewed:true): Promise<Publication>`; `listPublications(tourId:string): Promise<Publication[]>`; `readPublication(shareId:string): Promise<Publication>`. `publish_tour(id, expected_revision)` validates required content/owned photos and freezes the locked saved revision in one transaction. Public reading projects only the published DTO.

- [ ] Write failing tests: publication requires complete saved content and explicit review; dirty editors cannot publish; pending publication preserves newer input; stale revisions are rejected; retrying the same published revision returns its existing ID.
- [ ] Implement a readable learner preview and review confirmation covering facts, objectives, location use and practical instructions. Publish the saved version and show its actual share link/copy feedback. Recover publication links after reload.
- [ ] Implement immutable publications with no client update/delete grants and service-side authorization for referenced published photos. Do not expose account IDs or other private metadata in public results.
- [ ] Verify on the hosted backend that a later draft edit/replacement photo leaves the old publication and photograph available. Run focused UI/domain checks and commit. Do not describe a mocked snapshot assertion as live database evidence.

### Task 4: Learner Answers, Resume and Completion

**Files:** Create src/app/tour/[shareId]/page.tsx, src/features/participation/{TourPlayer,ActivityForm}.tsx, src/features/participation/service.ts, src/app/api/publications/[shareId]/participation/route.ts, src/app/api/publications/[shareId]/checkpoints/[checkpointId]/open/route.ts, src/app/api/publications/[shareId]/checkpoints/[checkpointId]/answer/route.ts, src/app/api/publications/[shareId]/completion/route.ts, supabase/migrations/004_participation.sql and tests/{ui/player.test.tsx,hosted/participation.test.ts}.

**Interfaces:** `startParticipation(publicationId:string): Promise<Participation>`; `readParticipation(publicationId:string): Promise<Participation|null>`; `openCheckpoint(publicationId:string, checkpointId:string): Promise<Participation>`; `saveAnswer(publicationId:string, checkpointId:string, text:string): Promise<Participation>`; `completeParticipation(publicationId:string): Promise<Participation>`. All derive the participant identity from authentication; SQL functions lock the same participation row for saves/completion.

- [ ] Write failing UI/service tests for manual-access labels, any-order visits, saved answer restoration, errors retaining input, pending transitions preserving newer input, required answers and completed read-only state.
- [ ] Implement public introduction/checkpoint navigation and Start/resume. Use ensureParticipant without replacing an existing author account; propagate newly issued SSR cookies onto the response and verify refresh restores the same participation. Render opened activities, short-lived reference-photo URLs, answer save feedback and answered/total progress.
- [ ] Implement owned participation reading and transactional start/open/save/complete operations. Only known published checkpoints are accepted; whitespace-only answers fail. Completion verifies all saved answers and rejects future writes.
- [ ] Verify two learner identities remain isolated, unknown links/checkpoints fail cleanly and overlapping answer/completion requests cannot leave a changed completed record. Run focused checks and commit.

### Task 5: Hosted Workflow, Deployment and Handoff

**Files:** Create playwright.config.ts, tests/e2e/author-learner.spec.ts, tests/hosted/setup.ts, a labelled two-checkpoint fixture, .github/workflows/checks.yml and docs/verification.md. Complete README.md and setup scripts.

**Interfaces:** `npm run verify` runs local tests, lint, TypeScript and production build. `npm run test:hosted` requires actual Supabase configuration and a confirmed development author; absent inputs are an actionable failure. `npm run test:e2e` uses the production server and real backend, with independent author and learner contexts.

- [ ] Add the browser workflow: author signs in, creates two checkpoints/photos, saves, reviews and publishes; a separate mobile-size learner opens activities, answers, reloads and completes. A second learner sees no first-learner answers. An author joins the tour without losing sign-in. A second mobile-size author context edits the saved draft; the old publication remains unchanged.
- [ ] Configure the user-controlled Supabase development project, email confirmation/redirects, anonymous sign-in and private bucket. Preserve its configured authentication protections and surface challenge/setup failures clearly. Use private local environment files and hosted environment settings. Obtain user help for credentials or provider sign-in when needed; do not copy experimental credentials silently.
- [ ] Run verify, hosted and browser suites. Diagnose failures and rerun affected checks. Perform an independent final review and address concrete defects before deployment.
- [ ] Deploy the reviewed app to Vercel when provider access is available. Set the real HTTPS origin and restricted authentication redirects. Verify sign-in, upload and learner completion on that deployment. Distinguish this from local-server checks.
- [ ] When a physical phone is available, check photo/file selection and the shared-link workflow. Record the actual result or its pending status. Document exact setup, image limits, anonymous-resume limits, manual access, test results and the usable app URL. Commit the complete verified deliverable.

## Plan Self-Review and Execution Choice

The tasks cover the approved manual workflow and all five review-focus cases. Interfaces share the same saved draft/publication/participation types. Configuration and setup are included in deliverables that need them, rather than independent scaffolding milestones. No Tour Studio subsystem or research dashboard is imported.

Execution will be learning-paced in this chat, following the sequence above. Use parallel focused investigation or review when useful without advancing later teaching increments. The full tasks share data and UI interfaces, so keep their contracts consistent while teaching them gradually. Review the revised first increment with the user before application implementation starts, and pause between increments for their questions and readiness.
