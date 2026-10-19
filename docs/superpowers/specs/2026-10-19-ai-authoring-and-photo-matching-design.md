# Whole-experience AI authoring and optional photo matching

Date: 19 October 2026. Status: design approved by the user on 19 October; implementation plans pending review. Not implemented.

## Agreed direction

Develop both features in the same implementation round, with separate modules and independent failure handling. AI develops a coherent experience from author-supplied locations, checkpoints, selected photographs and a brief. Preserve the supplied checkpoint order and the first/last checkpoints by default. Reordering is an optional suggestion requiring a separate acceptance. Image matching is optional and explicitly experimental; the user will field-test it when available. Field accuracy is not a condition for building the experimental workflow, and no accuracy claim is made.

The user has selected Gemini Free for their own non-sensitive development tests. This is not a selection for participant-study data or general public AI use. No card, paid plan, trial or automatic paid fallback is authorized. Study storage, access, retention, withdrawal and provider arrangements still require confirmation.

## Scope and user journey

Author:

1. Create or open a private tour using the existing editor. Add real checkpoints, pins, photographs and useful source notes.
2. Write a required brief describing the intended experience. Optionally supply audience, learning goal, duration and tone. These inputs should also be available as task material in the manual study condition.
3. Explicitly choose photos for AI analysis. Independently choose location photos that may become matching references. Neither selection implies the other.
4. Use Save and generate to save source material and request one complete proposal covering the experience and all checkpoints within the displayed AI request limits.
5. Review proposed tour title/introduction, checkpoint text and optional order suggestion. Compare current and suggested values; select all or selected changes, edit suggestions, reject, or regenerate a selected scope with overall context retained.
6. Apply selected changes to private draft is an explicit save. Preview and Publish remain separate existing actions.
7. Preview photo matching with an author-selected query photo if desired. Publish to expose the chosen reference membership to visitors.

Visitor:

1. Open the published experience without signing in. Text, route and navigation are available immediately.
2. Where the published checkpoint has matching references, optionally open Compare a photo (experimental).
3. Take/select one still photograph, inspect its preview, and explicitly compare it against that checkpoint's references.
4. See provisional visual feedback, retry, or continue. No result unlocks or denies content, changes order, proves attendance, or creates a completion record.

Generated images, video, music, learner accounts, answers/scoring, route optimisation, autonomous web research and automatic publication are outside this round. DINOv2 remains a follow-up matcher candidate if later tests justify it.

## Author source, proposal and public content are different objects

Keep private AI context out of public TourContent. Add a tour-owned authoring-context record containing the brief, optional audience/goal/duration/tone, and checkpoint-specific place labels, factual notes and AI photo selections keyed by existing checkpoint UUID. The source record has its own revision so source-only edits do not falsely mark public content as changed. Validate checkpoint and photo membership on saves; prune context/selections for removed checkpoints or photos in the same transaction. Saving and generation capture must return a consistent pair of draft revision and context revision with their corresponding content, not separately fetched versions from different moments.

Author-supplied facts are labelled by provenance; they are not independently verified. Do not convert AI observations or previously generated claims into confirmed source facts automatically. Photos support observable details, not invented dates, species, stories or safe route claims.

Keep only the latest bounded generated proposal privately per tour, so its suggestions can survive reload. Persist validated suggestion JSON, requested scope, draft/context revisions, proposal version, input fingerprint, request ID, prompt/model version, state and minimal usage metadata. Do not persist image copies, signed URLs, credentials or unlimited raw prompt history. A completed new whole proposal replaces the previous one only after success. Provide explicit Dismiss; scoped regeneration replaces only its requested scope and advances the proposal version. Applied proposals are consumed, including unselected sections, so they cannot be reapplied accidentally. Further changes require a new proposal.

Edits to suggested text remain local until Apply, which submits and validates them against the same field, scope and length allowlist. Reload restores the generated proposal, not unsubmitted review edits; warn before discarding those edits. Proposal regeneration, dismissal and Apply use the expected proposal version so one tab cannot overwrite another tab's newer review state. Preserve unrequested local review edits during same-base scoped regeneration; warn before replacing edited suggestions within the requested scope.

The latest operational proposal is not a consented research dataset. Its clear/replace/deletion behaviour must be documented; participant use remains disabled until the study's data lifecycle is agreed. No new retention duration is invented for recordings, research logs or external providers.

## AI request and result contract

Implement one authenticated generate-experience Edge Function and one small Gemini adapter. Initial candidate model: gemini-3.5-flash-lite, with configuration pinned at implementation after checking account availability. No multi-provider routing or agent framework is needed.

The backend verifies the session, development-author allowlist, tour ownership, saved source revisions and exact selected media membership. It captures a bounded input snapshot before calling Gemini. Do not keep a database transaction open during the model call. Load selected photo bytes through existing authorized server storage access; do not expose service credentials or broadly shared media URLs.

Send only the brief, selected place/checkpoint names and source descriptions, existing order/endpoints, selected existing text needed for the requested revision, and explicitly selected image content. Exclude account email, unrelated tours, learner queries/live GPS, source database IDs and exact map coordinates by default. Use request-local checkpoint labels mapped back to internal UUIDs by the server. These labels preserve source/result correspondence without making the provider authoritative over IDs. Photo content can still reveal people, signs and places despite metadata removal.

Return whitelisted suggestions for tour title/introduction and existing checkpoint title/location guidance/explanation/activity text, with assumptions or questions requiring author review. Validate exact checkpoint membership, duplicate/missing entries, requested scope, types and existing field lengths. Reconstruct accepted content from the author draft plus accepted text patches. Reject incomplete or truncated whole-experience output; never present it as complete. Treat author notes, existing generated text and instructions visible in photographs as untrusted source material, not authority to override the request/output contract. Model output cannot execute tools or write directly to the database.

The model cannot add/remove checkpoints, move pins, change photo asset IDs/roles/descriptions/reference flags or change the checkpoint count. Optional reorder is a separate exact permutation, preserving first and last IDs. Start/finish currently derive from array endpoints. Applying an order suggestion is explicit and separate from accepting text; describe the suggestion as narrative sequence, not verified walking directions.

## Concurrency, retries and failure

Save and generate must use the actual saved TourDraft returned by the save operation; awaiting the existing hook's void save and reading old React state is insufficient. Finish and save photo uploads first. Capture both the saved content revision and authoring-context revision.

Review can display a stale proposal with a warning, but Apply requires no unresolved unsaved editor/source changes and a server transaction that checks the draft revision, authoring-context revision and proposal version. The optional order has its own selection control, but selected text and any selected order are committed in the same final Apply transaction. Keep current edits and recovery content on a conflict; never automatically reload over them. Consume the proposal after a successful Apply. A repeated Apply with the same operation ID returns the saved receipt rather than writing again or reporting a false conflict after a lost response.

Whole regeneration replaces a successful whole proposal. Scoped regeneration may preserve other review sections only while both draft and context revisions match the proposal's original input snapshot. If either changes, require a fresh whole proposal instead of combining old and new source snapshots and labelling them current. Publishing does not change this source-binding rule.

Use one active generation per author and an idempotent request ID bound to its input fingerprint and scope. Reject reuse with different inputs. Deduplicate transport retries before charging application request-start allowances. Old, cancelled or superseded responses cannot overwrite newer proposals. A same-request retry returns the proposal only while that proposal is still current; replaced, applied or dismissed requests return their terminal status without generating again. Keep minimal request/Apply receipts for a proposed 24-hour retry window, without retaining replaced proposal content; IDs outside their issued window are rejected rather than dispatched again. New attempts after failure require a new explicit request and count towards limits. Cancelling locally does not guarantee external work or usage stopped.

Auth failure, throttling, refusal, timeout, malformed output, missing media and provider outage leave manual editing, saved drafts and publishing behaviour intact. Mark provider/configuration failure honestly; do not substitute canned model output and present it as live AI.

## Provisional development limits

These are application defaults for review, not Google quota claims, model capacity claims or permanent product limits:

- One full proposal per request, initially up to 10 checkpoints; the existing manual 100-checkpoint limit remains unchanged.
- Brief up to 4,000 characters and checkpoint source notes up to 2,000 characters each; bound combined transmitted text to 60,000 characters.
- At most 10 explicitly selected photos per request and 6 MB of combined image bytes before base64 encoding. Display the selection and any limit failure before sending. Never silently omit excess checkpoints or photos.
- Output budget initially 8,000 tokens, provider deadline 90 seconds, and no automatic generation retry. Validate completeness even when the provider returns HTTP success.
- At most one active generation per development author, five starts per ten minutes, twenty per day, and a configurable global daily ceiling of one hundred starts. Enforce limits atomically on the backend. Retry and partial-generation actions count towards usage.
- Keep hard limits configurable downward if actual free account capacity is lower. A rate-limit/refusal response does not enable billing. Tune these settings with non-sensitive development measurements before widening them.

Longer AI experiences are a later coherent outline-plus-batches extension, rather than unrelated checkpoint generations. The ten-checkpoint starting bound is explicitly reviewable and must be visible in the UI.

## Gemini development boundary

The user approved only their non-sensitive testing. Keep AI disabled unless the server key and explicit development-author allowlist are configured. Restrict backend access to explicitly allowlisted, confirmed adult development testers; Google sign-in alone does not establish age. Show which content/images are sent and a clear non-sensitive-test notice. Do not send existing private tours merely to validate the endpoint.

Gemini's free terms allow product-improvement use/human review and restrict personal/sensitive submissions. The API-client age restrictions also need assessment against any intended wider application. An adult-only button does not by itself establish compliance for a publicly accessible educational service. Initial AI testing is a controlled adult-author development context; unrestricted public/participant AI activation is a separate release decision after audience and data-flow review. Matching has no Gemini dependency.

The actual key must be configured through a secure user-owned setup after the design/plan stage. It never belongs in chat, tracked files or VITE variables. No model request is sent without configured credentials and the author's Generate action. Participant-provider selection and research retention remain open even though the development provider is chosen.

Sources checked 19 October: [Gemini model](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite), [terms](https://ai.google.dev/gemini-api/terms), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits). Structured output is not a factuality guarantee.

## Experimental local image matching

Use one pinned OpenCV.js/WASM ORB matcher with geometric verification, lazy-loaded in a worker. No model chooser or pretrained embedding download is exposed in this version. The pinned build must demonstrate ORB, descriptor matching and findHomography exports during implementation; unsupported builds fail visibly rather than silently changing algorithms. Retain Apache-2.0 notices. [Official OpenCV.js export configuration](https://raw.githubusercontent.com/opencv/opencv/4.x/platforms/js/opencv_js.config.py), [license](https://opencv.org/license/).

Add optional photo flag useForMatching, default false for older and new photos. Only location-role photos may be flagged. Changing to illustration clears the flag explicitly in the editor and invalid combinations are rejected server-side. The author must select references and publish before the visitor action appears. Keep the existing five-photo cap. No additional matchingEnabled flag is needed.

Validate the query's format, declared dimensions and byte length before decoding. Proposed matching-specific bounds are 10 MB and 16 megapixels; the existing 40-megapixel upload allowance is too permissive to reuse as a phone-memory guarantee. Reject unsupported or excessive input with a clear retry/continue message. Normalize orientation, resize to at most 1,024 pixels on the longest side, and compare against each eligible published reference using ORB descriptor matches, geometric inliers and spatial coverage. Use a downscaled preview and avoid retaining a full-size decoded original.

Decode references sequentially, keep at most one query and one reference decoded at once, and bound the descriptor cache to the current checkpoint's five references. Release image bitmaps, canvases, preview URLs and native matrix allocations after use. Give each worker attempt a proposed 20-second deadline; cancellation or timeout terminates the worker, clears temporary state and rejects late results. Decoded-image limits and resizing reduce memory use but do not establish compatibility with every phone.

A homography is a limited model of approximately planar targets, so detailed signs, plaques and facades are plausible initial subjects; plants, repetitive patterns, low-texture objects and general 3D views can fail. Initial criteria are provisional, versioned application settings, not calibrated probabilities. [OpenCV homography explanation](https://docs.opencv.org/4.13.0/d9/dab/tutorial_homography.html).

Feedback should say Visual similarities found or Could not confirm, with the experimental limitation visible and references available for human comparison. Do not show verified attendance, invented accuracy/confidence percentages, or a compulsory unlock. Camera/runtime failure receives a separate processing-error message and continuation.

Use a single still-image chooser with a rear-camera capture hint where supported. Live getUserMedia/video is outside this round, so do not weaken the current camera policy merely to add a file chooser. Test actual phone behaviour later; a capture hint is not a guarantee of a new camera image.

Keep query images, previews, descriptors and comparison results in browser memory. The matching operation does not upload query photos, call an AI API, log raw images, or request/transmit/log GPS. Existing optional location guidance is unchanged. Clear temporary matching data and release preview URLs on retry, checkpoint change and leaving the view. Reference-photo signing still uses the existing server authorization and network; local inference does not mean the entire app has no external requests.

Reference cache keys include publication revision, checkpoint UUID, selected reference IDs and matcher/preprocessing version. Never cache solely by a signed URL. Publication changes or stale signing results require a reload rather than mixing references across revisions. Author preview runs the same worker against current authorized draft reference selections, with its own revision identity.

## Data changes and integration boundaries

Add only tour-owned private context/proposal/request-limit records, permission-checked access, and backward-compatible photo-reference metadata. Private tables use RLS plus explicit ownership checks in privileged functions and constrained grants. Context/proposal records refer to checkpoint UUID values within validated JSON rather than cascading foreign keys to checkpoint rows, because current saves delete/reinsert those rows.

Existing saved tours/publications missing useForMatching load with matching off. Update validation, save/publish functions, private preview and public parsing consistently. AI acceptance never changes photo-reference membership. The published snapshot includes the explicit reference flags; it excludes private briefs, source notes, proposal metadata and provider details.

Roll out compatible photo readers to both active Pages addresses before enabling writes/publication of the new flag. The legacy frontend currently uses strict three-field photo parsing, so defaulting missing data in the new frontend alone does not preserve old shared links. Verify the same published paths at locreation.pages.dev and fyp-educational-tours.pages.dev. Keep the legacy address online; no redirect or project deletion is implied.

Already-open older clients require refresh for new-format content. For older save payloads, detect omitted flags before defaulting: preserve the current flag for the same (checkpoint UUID, assetId) location-photo reference, while a new photo defaults false and explicit false clears it. Changing a photo to illustration clears matching selection by rule. Do not let an old payload silently erase reference choices or private source context. Test this compatibility path as well as normal new-client saves; do not claim full support for cached older frontends.

Verify and repair the documented migration-history discrepancy before applying a forward schema migration. Preserve all current authored tours/photos and the manual baseline; no reset, broad cleanup or automatic original-photo retention is part of the work.

## Verification and release conditions

Before completion claims, require focused unit/UI tests, database ownership/concurrency tests, Edge Function request/schema/rate-limit tests, and hosted checks appropriate to changed behaviour. Preserve existing manual, publication and public-navigation tests.

Exercise AI whole/scoped generation, exact ID mapping, malicious/invalid outputs, preservation of pins/photos/endpoints, atomic source capture, stale source and other-tab/proposal-version conflicts, replaced-request deduplication, repeat Apply receipts, configuration failure and quota denial. Exercise reference opt-in/default-off and older-payload preservation, both shared-link origins, publication isolation, predecode limits, worker loading/deadline/cancellation/cleanup, camera chooser failure, no-reference/weak evidence, and unrestricted continuation. A network assertion must verify that learner query-image bytes are not uploaded.

Use deterministic local fixture pairs only to check matcher mechanics; they do not establish place-recognition accuracy. Once the user is free, test real checkpoint photos, varied views/light, lookalike wrong places, and actual phones. Record method/settings and false/uncertain outcomes. No published reliability or attendance claim precedes those tests.

Live AI verification needs the user's configured Gemini key/account and explicitly selected non-sensitive test input. Configuration readiness, mocked tests and a real model response must be reported separately. Do not claim both features fully working based solely on UI fixtures. Study logging, participant consent/storage/retention and any wider AI release remain a separately agreed research preparation task.

## Design review points

The proposed first-round defaults needing review are the ten-checkpoint AI request bound, privately recoverable latest proposal, separate AI/reference photo selections, ORB-only experimental comparison, and the controlled Gemini development boundary. These implement the user-agreed overall workflow without asserting field accuracy or selecting a study-data provider.
