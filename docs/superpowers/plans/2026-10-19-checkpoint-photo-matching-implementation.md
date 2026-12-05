# Optional Checkpoint Photo Matching Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Let authors explicitly select real checkpoint reference photos and let visitors optionally compare a still photo locally, with experimental feedback and unrestricted continuation.

**Architecture:** Add one backward-compatible reference flag to existing photo metadata. A lazy OpenCV.js/WASM worker runs ORB plus geometric verification against references belonging to the currently loaded published revision. Query photos never enter Storage, Gemini, application logs or research records.

**Tech Stack:** Existing React/TypeScript/Vite, native file/camera chooser, image-header inspection and browser workers; pinned OpenCV.js/WASM 4.13.0; existing Supabase photo signing; Vitest/PGlite/Playwright.

**Spec:** [Approved combined design](../specs/2026-10-19-ai-authoring-and-photo-matching-design.md), approved 19 October 2026. Both plans were approved for implementation in this chat on19 October2026. Coordinate its release with the [AI authoring plan](2026-10-19-ai-authoring-implementation.md); matching itself does not require a Gemini account or key.

## Global Constraints

- Same implementation round as AI, separate failure handling. Existing manual content/navigation remain available. No field-accuracy prerequisite before building the experimental workflow.
- Only role=location photos explicitly selected as references. Missing useForMatching means false; existing five-photo/checkpoint limit remains. AI-context photo selection and reference selection are independent.
- Matching uses published checkpoint membership/revision, never a later private draft. Author preview explicitly uses the authorized current draft identity instead.
- At most10MB/16megapixels for a query, header validation before decode, normalized orientation, longest processing side1,024pixels, sequential references, at most one query plus one reference decoded, cache only the current checkpoint's up-to-five descriptors.
- Twenty-second matching-attempt deadline, cancellation/timeout terminates its worker, late results ignored, temporary files/bitmaps/matrices/preview URLs released on retry/checkpoint change/exit.
- No query-photo upload, provider AI call, raw-image logging, matching-related GPS request/transmission/logging, persistent result or attendance claim. Existing optional map/GPS guidance remains unchanged.
- Feedback: Visual similarities found, Could not confirm, or a separate processing error. No probability/accuracy percentage and no content unlock or denial.
- Still-image file chooser with rear-camera capture hint where supported. No getUserMedia/video or relaxation of camera=(). No DINOv2, model picker, server image matching or offline promise.
- Both locreation.pages.dev and fyp-educational-tours.pages.dev receive compatible readers before new flag writes/publications. Older open tabs may require refresh; preserve existing shared paths and older payloads' unrelated reference choices.

## Review Focus

1. Older frontend save payloads can silently erase matching metadata; Task1 tests omission versus explicit false, scoped to checkpoint UUID plus assetId.
2. A small compressed file can decode to excessive memory; Task2 tests image dimensions before decode, sequential reference processing and cleanup.
3. A cancelled worker can finish after navigation and display the wrong checkpoint's result; Tasks2/4 test operation identity, cancellation and timeout.
4. A stale signed reference response can mix publication revisions; Task4 tests explicit scope, stale signing and cache invalidation.
5. A synthetic transformed image can pass while a real place fails; Tasks3/5 separate fixture mechanics from field accuracy and keep continuation enabled.

## File map and rollout boundaries

Modify src/domain/{tour,validation}.ts, editor/PhotoPicker.tsx and public/viewer/preview integration points. Create one matching feature folder with types.ts, matching-worker.ts, matcher.ts, usePhotoMatching.ts and PhotoMatchPanel.tsx. Keep PhotoGallery responsible only for display; reuse/export its existing PhotoScope type rather than making it run inference. Extend existing image-header inspection instead of adding another image library.

Create the photo_matching migration only through the installed CLI migration new command at execution, using its returned timestamped path. No historical migrations are edited. Tests use the filename-ordered loader introduced in AI Task2, or make that same small loader change if matching is executed first.

The public build flag VITE_ENABLE_PHOTO_MATCHING defaults false. It controls the reference writer UI and emission of new metadata as well as the visitor action. It is a release switch, not an authorization boundary. Compatible readers accept optional useForMatching without materializing a missing key in legacy save payloads; false interpretation alone is sufficient. Backend validation remains authoritative.

### Task 1: Reference metadata and reader-before-writer compatibility

**Files:** Modify src/domain/{tour,validation}.ts, src/features/editor/PhotoPicker.tsx, src/lib/config.ts, scripts/check-config.mjs, .env.example and tests/unit/validation.test.ts. Create the CLI-generated photo_matching migration and tests/database/matching.test.ts; extend tests/ui/editor.test.tsx.

**Interfaces:** PhotoRef adds optional useForMatching?:boolean; omitted reads as false. Export eligibleMatchingPhotos(checkpoint:Checkpoint):PhotoRef[] from matching/types.ts, returning only location photos with the flag true. New enabled clients send explicit booleans. Before writer enablement, new readers omit absent flags instead of adding a false key during parsing/saves.

SQL canonicalization accepts three-field old photos or four-field new photos. An omitted flag preserves the current stored flag only for the same (checkpoint UUID,assetId) reference with role=location. A new/moved reference defaults false. An old payload explicitly changing role to illustration normalizes missing flag to false; explicit true+illustration is rejected. Explicit false always clears. Normalize before strict validation/defaulting, preserving existing media ownership and max-five checks. Publishing snapshots the canonical flag and never private source context.

- [x] Write failing unit/database/UI tests for missing flags, explicit true/false, illustration exclusion, same-asset/different-checkpoint omission, role change by an older client, over-five photos, foreign/not-ready assets, unchanged legacy public content, private draft/public reference isolation, and AI text Apply preserving flags. Key assertions:
  ```ts
  expect(eligibleMatchingPhotos(oldCheckpoint)).toEqual([]);
  expect(savedSameReference.useForMatching).toBe(true);
  expect(savedMovedReference.useForMatching).toBe(false);
  expect(savedIllustration.useForMatching).toBe(false);
  ```
- [x] Run npm.cmd test -- tests/unit/validation.test.ts tests/ui/editor.test.tsx and npm.cmd run test:database -- tests/database/matching.test.ts; expect new assertions fail before implementation. Discover CLI help and generate the photo_matching file; do not apply it live yet.
- [x] Implement optional readers, backend normalization/validation and explicit reference checkbox. Clear the flag in the editor when role changes. Gate all new flag writers behind the release flag, without hiding location guidance or AI context controls. Preserve context pruning/legacy protections from AI Task2 when replacing any shared save function definition.
- [x] Re-run targeted tests and typecheck. Add a compatibility test proving reader-only mode can parse flagged data but still saves old unflagged data without inserting unsupported keys. Exercise new-save and legacy-save paths, not just a Zod parse.
- [x] Commit: feat: add opt-in checkpoint references with compatible photo readers.

### Task 2: Pinned runtime, safe input preparation and worker lifecycle

**Files:** Create src/features/matching/{types,matching-worker,usePhotoMatching}.ts, public/vendor/opencv/4.13.0/{opencv.js,LICENSE,COPYRIGHT,manifest.json} (official embedded WASM), tests/unit/matching-lifecycle.test.ts and tests/browser/{matching.html,matching-runtime.spec.ts}. Create playwright.matching.config.ts. Modify src/features/media/images.ts and tests/unit/images.test.ts only for reusable matching-specific bounds; existing upload behavior remains40MP/10MB/1600pixels.

**Interfaces:** inspectImage(bytes:Uint8Array,limits?:{maxPixels:number;maxBytes:number}):ImageInfo preserves current defaults. Types: MatchingIdentity={mode:'public';shareId:string;revision:number;checkpointId:string;assetIds:string[]}|{mode:'author';tourId:string;draftRevision:number;checkpointId:string;assetIds:string[]}; MatchInput={operationId:string;identity:MatchingIdentity;query:File;references:{assetId:string;bytes:ArrayBuffer}[]}; MatchResult={operationId:string;identity:MatchingIdentity;status:'similarities'|'unconfirmed';methodVersion:string}. Worker messages also include ready, preview (downscaled Blob), progress and safe error codes. No raw descriptor or debug score is user-visible.

usePhotoMatching(identity:MatchingIdentity|null) exposes prepare(file:File):Promise<void>, compare():Promise<void>, cancel():void, retry():void, state, previewUrl and result. Preparation previews only after predecode validation. Compare is a separate author/visitor action. Use operation+identity checks on every asynchronous completion. Unsupported createImageBitmap/OffscreenCanvas/worker/runtime produces a clear optional-feature error and allows continuation.

- [x] Write failing lifecycle tests with a fake worker: 10,000,001-byte or16,000,001-pixel query rejected before decode; current10MB/16MP bounds accepted; cancellation/20-second deadline terminates worker; old operation/identity ignored; every preview URL revoked; retry and unmount clear data; only one reference is decoded at a time.
- [x] Run npm.cmd test -- tests/unit/matching-lifecycle.test.ts tests/unit/images.test.ts; expect missing worker lifecycle support. Add a local Playwright harness served by existing Vite on127.0.0.1:5174; its config is separate from credential-free hosted public-viewer tests. Do not expose the harness in the production build.
- [x] Obtain official OpenCV4.13.0 artifacts only after implementation approval, retaining Apache-2.0 notices and recording exact source/version/SHA256 in manifest.json. Verify ORB creation, descriptor matching and findHomography exports in the actual pinned artifact. If the prebuilt file lacks them, build that exact official release with the required exports; do not silently swap algorithms or claim the runtime is ready. Keep downloads/build work separate from user photo data.
- [x] Implement bounded header inspection and worker normalization/preview/lifecycle. Keep query pixels/descriptors in memory, release the original decoded bitmap after downsizing, and free native allocations with finally. Self-host the JS/WASM; keep them lazy and outside the initial viewer bundle. Run npx.cmd playwright test --config playwright.matching.config.ts --grep runtime to prove exports and worker messaging with the real WASM, then targeted Vitest and build. Expect pass; unsupported environments get the documented fallback.
- [x] Commit: feat: add bounded local photo worker and pinned OpenCV runtime.

### Task 3: ORB matching and provisional geometric decision

**Files:** Create src/features/matching/matcher.ts, tests/unit/matching-decision.test.ts, tests/browser/matching-pairs.spec.ts and tests/fixtures/matching/{reference.png,perspective.png,unrelated.png,plain.png}. Modify matching-worker.ts to call the matcher. Use invented textured signs/graphics generated locally as fixtures; none represents real field validation.

**Interfaces:** export MATCHER_VERSION='orb-v1'; compareReferences(query:ImageData,references:AsyncIterable<{assetId:string;pixels:ImageData}>,cv:OpenCvRuntime):Promise<{status:'similarities'|'unconfirmed';diagnostics:MatchDiagnostics}>. OpenCvRuntime is the minimal typed export surface proved in Task2; MatchDiagnostics={candidateCount:number;inlierCount:number;inlierFraction:number;coverageX:number;coverageY:number}, with coverageX/Y the minimum inlier extent over both compared images. Diagnostics are bounded in-memory test/debug values only, never user probabilities or uploaded logs. Worker integration lazily decodes/yields one reference at a time through the async iterable and releases it before requesting the next; the public result remains MatchResult from Task2.

Initial provisional settings: ORB1,000features, Hamming nearest-neighbor descriptor matching with0.75 ratio, at least12 candidate matches, RANSAC reprojection threshold3pixels, at least10 inliers, inlier fraction at least0.5 and inlier extent covering at least10% of each image on both axes. Reject missing, non-finite or singular homography and self-intersecting projected corners. A single eligible reference satisfying all criteria produces similarities; every other evidence outcome is unconfirmed. These are tunable/versioned heuristics, not calibrated accuracy. Repetitive patterns/lookalikes remain a documented limitation.

- [x] Write failing pure decision tests at threshold boundaries, zero descriptors, repeated/degenerate correspondences, invalid matrix, absent references and all-unconfirmed output. Assert no divide-by-zero, no NaN acceptance and no exception from a blank image.
- [x] Run npm.cmd test -- tests/unit/matching-decision.test.ts; expect missing matcher decisions before implementation. Add actual-WASM browser pair tests using the local harness.
- [x] Implement grayscale/ORB descriptors, nearest-neighbor filtering, geometric verification and spatial checks. Free Mat/keypoint/match/mask objects for each reference even on exception. Stop after the first acceptable reference and retain no raw query image after clearing the attempt. Keep thresholds as one versioned constant, not a model-selection UI or configurable platform.
- [x] Run targeted Vitest plus npx.cmd playwright test --config playwright.matching.config.ts. Require perspective fixture similarities, unrelated/plain fixtures unconfirmed, and worker cleanup/deadline cases passing on the actual runtime. If fixtures fail, investigate mechanics; do not lower thresholds merely to label a real location verified.
- [x] Commit: feat: compare checkpoint photos using experimental ORB geometry.

### Task 4: Optional visitor and author-preview integration

**Files:** Create src/features/matching/PhotoMatchPanel.tsx and tests/ui/photo-matching.test.tsx. Modify matching/usePhotoMatching.ts, src/features/viewer/{TourView,PublicTourPage}.tsx, editor/PreviewPage.tsx, media/PhotoGallery.tsx only to export/reuse its scope type, and app/styles.css. Reuse media/api.ts signPhotos instead of adding a second signing service.

**Interfaces:** TourView adds renderMatching?:(checkpoint:Checkpoint)=>ReactNode; PhotoMatchPanel({checkpoint,identity,scope}:{checkpoint:Checkpoint;identity:MatchingIdentity;scope:PhotoScope}) uses the hook. Public identity is constructed from the loaded Publication and selected eligible asset IDs; author identity uses the saved bundle's draft revision. Reference-cache identity additionally includes MATCHER_VERSION and preprocessing version, never just signed URLs.

- [x] Write failing UI tests for no references/action absent, separate chooser-preview-Compare steps, file capture hint, expired signing/reload, publication switch/cache discard, checkpoint change/cancel, backend reference failure, unsupported image/runtime, retry, clear feedback and every checkpoint still accessible. Assert no geolocation request and no AI generation call from matching.
- [x] Run npm.cmd test -- tests/ui/photo-matching.test.tsx tests/ui/viewer-navigation.test.tsx; expect new optional panel assertions fail before integration.
- [x] Implement lazy panel only for eligible references and enabled release flag. Select one still image with accept=image/jpeg,image/png,image/webp and capture=environment hint. Sign the exact published reference subset using existing revision-aware signing; fetch reference bytes sequentially and enforce stored-photo bounds before worker transfer. Treat publication_changed as a reload state and never merge old/new references. Author preview uses explicit author scope and saved reference membership, with unsaved edits directing the author to save/preview first.
- [x] Re-run UI/navigation tests and local browser harness at desktop/390px. Check keyboard focus, labelled controls, visible experimental limitation and readable progress/error messages. A real chooser/camera check on an actual phone remains separate evidence; viewport emulation is not that check.
- [x] Commit: feat: expose optional local checkpoint photo comparison.

### Task 5: Two-origin rollout and honest combined verification

**Files:** Modify tests/e2e/public-viewer.spec.ts, create tests/e2e/photo-matching.spec.ts, update docs/{setup,operations,verification,continuation}.md. Use an explicitly fictional matching publication fixture; keep generated hosted harnesses and private authenticated artifacts out of deployments.

**Interfaces:** Existing npm scripts remain; dedicated matcher browser checks use playwright.matching.config.ts. Network evidence inspects outbound requests without exporting query image content. Release requires both plans' relevant checks, not simply a successful build.

- [x] Run npm.cmd test, npm.cmd run test:database, npm.cmd run test:edge, npm.cmd run lint, npm.cmd run typecheck, npm.cmd run check:config, npm.cmd run build and npx.cmd playwright test --config playwright.matching.config.ts. Add browser network assertions allowing only document/static runtime/reference-photo GETs and the exact sign-photos control POST; reject query-byte/file/base64 payloads, Storage upload, AI calls and analytics beacons from the matching flow.
- [x] Complete the AI plan's backup/history preflight first. Apply its compatible bundle RPC migration before any frontend using those RPCs. Deploy the compatible frontend with VITE_ENABLE_PHOTO_MATCHING=false explicitly to both Pages projects using the existing reviewed Wrangler upload route. Verify old shared paths and unflagged author saves at both addresses before enabling new metadata writes. No billing, domain change, redirect or project deletion is needed.
- [x] Review/apply the photo_matching migration, recheck owner/media/publication rules including cached older payload behavior, then build with the reference writer switch enabled and deploy that build to both origins. Verify existing link paths, new reference publication, private preview and actual-WASM viewer results. Record deploy IDs and artifact/version/hash; old cached tabs are required to refresh. Preserve the ability to disable the optional UI without deleting flags or authored data.
- [x] Run hosted checks with FYP_E2E_URL set to each exact address and explicitly approved test share IDs. Check unauthenticated continuation, photos/map/attribution, reference opt-in/out, clear unsupported/error states, revision isolation and no query upload. Separately ask the user for a physical-phone chooser/comparison check when free; do not block the built experimental release on a field-accuracy dataset.
- [x] Update verification/operations with actual mechanics results, tested browsers/devices, provisional thresholds, ORB limitations, latest-reference publication behavior, data cleanup and any live-AI/phone/field checks still unverified. Write a concise field-test checklist (same place across light/view changes, different/lookalike places, uncertain/failure counts). No accuracy, verified attendance or study-readiness claim is made. Commit: docs: verify combined AI and optional matching release.

## Execution handoff

Review this plan together with the AI plan and confirm an execution method before product changes. Recommended: native implementation in this session with a fresh whole-branch review before deployment. Matching may be built/tested while Gemini credentials are pending; both feature results must be reported separately. Self-review this plan against the spec before presenting it to the user.

Sources: [OpenCV4.13 homography tutorial](https://docs.opencv.org/4.13.0/d9/dab/tutorial_homography.html), [official JS export configuration](https://raw.githubusercontent.com/opencv/opencv/4.x/platforms/js/opencv_js.config.py), [license](https://opencv.org/license/). Verify exports in the pinned4.13.0 artifact rather than assuming a moving4.x configuration proves them.