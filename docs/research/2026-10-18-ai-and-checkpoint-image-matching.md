# Locreation: AI assistance and checkpoint image matching research

Research date: 18 October 2026, Asia/Kuala_Lumpur.
Status: source review and primary-source research, with proposed experiments. No model benchmark, field experiment, account setup, API call carrying user data, live-service inspection or application deployment was performed. This is not an approved implementation specification or a security audit. At the initial research date, providers, study-data storage and retention were undecided; subsequent decisions are recorded below.

## User decisions after the initial research: 19 October 2026

The user now wants AI authoring and optional image matching developed in the same round, with image-matching field testing later when available. AI should develop a whole experience from author-supplied checkpoints, locations, photos and a brief. Preserve checkpoint order/start/finish by default, with separately accepted reorder suggestions. Gemini Free is approved only for the user's non-sensitive development tests; study processing remains undecided. This supersedes the initial matching-first sequence and checkpoint-only generation recommendation below. The combined written design is [AI authoring and photo matching](../superpowers/specs/2026-10-19-ai-authoring-and-photo-matching-design.md), approved on 19 October. The coordinated [AI plan](../superpowers/plans/2026-10-19-ai-authoring-implementation.md) and [matching plan](../superpowers/plans/2026-10-19-checkpoint-photo-matching-implementation.md) are pending user review before product implementation. The remaining 18 October findings are retained as the research record.

## Original research recommendation (18 October)

The current manual prototype is a sufficient foundation. Keep its authoring, private-draft, explicit-publication and unrestricted visitor flows. No rebuild or broad product expansion is indicated by this review. Readiness to develop the features is different from readiness to collect participant research data.

Research two independent additions: author-reviewed content suggestions, and optional recognition of a specific physical checkpoint. Preserve the manual workflow as an evaluation baseline. First test matching feasibility on real places, because reliable recognition is the less certain part. AI documentation and synthetic-example evaluation can proceed alongside that work.

## What the current application already provides

| Existing foundation | Reuse for the proposed features |
|---|---|
| Structured checkpoint UUIDs, text, coordinates and photos | Supply a small, explicit context for one checkpoint rather than an entire database or tour |
| Photo purpose distinguishes location-guidance photos from learning illustrations | Choose real location photos for matching; exclude decorative/educational illustrations |
| Up to five photos per checkpoint, with browser and server image preparation | Start with two or three useful reference views within the existing cap; do not increase it without evidence |
| Private drafts, conflict detection, recovery and explicit publish | Suggestions can remain separate until accepted, without publishing or overwriting newer edits |
| Stable public link and a separate current publication snapshot | Visitors and matching requests can use the published references, not later private edits |
| Authenticated server functions and private photo storage | Reuse authorization patterns for an AI endpoint and any derived reference assets |
| Free checkpoint navigation and map/GPS fallbacks | Matching can fail or be uncertain without denying checkpoint access |

Source evidence: [content types](../../src/domain/tour.ts), [photo editor](../../src/features/editor/PhotoPicker.tsx), [draft state](../../src/features/editor/draft-state.ts), [draft saves](../../src/features/editor/useDraft.ts), [API calls](../../src/features/tours/api.ts), [media processing](../../supabase/functions/_shared/image.ts), [visitor navigation](../../src/features/viewer/TourView.tsx), and [operations](../operations.md).

The reported test counts in verification.md are historical release evidence, not checks rerun for this report. Source review does not establish today's live availability or complete participant-study readiness.

## Additions and decisions, in priority order

| Item | When needed | Minimum useful scope |
|---|---|---|
| Stable baseline and comparable tasks | Before comparing manual and AI authoring | Freeze app/task versions and preserve task outputs. Provide equivalent audience, goals, factual material and time constraints to both conditions. A new AI-only form must not accidentally give that condition better source information. |
| Consent, storage, retention, withdrawal and deletion | Before collecting participant data or sending it to an external AI | Confirm arrangements with Dr Marina. Separate operational content, study records and provider-side processing. Specify published-link visibility, retained images, access and deletion limitations. |
| Small research-event record/export | Before the study, with agreed consent and storage | Pseudonymous session/task IDs, condition, app/model/prompt versions, timings, errors, accepted/edited/rejected suggestions and matching/fallback outcomes. Do not collect raw photos or movement trails by default. |
| Safe request and schema boundaries | Alongside the new features | Ownership checks, selected-context allowlist, revision binding, structured output validation, bounded requests, timeouts and cancellation; server-side API secrets and enforceable usage limits for hosted AI. |
| Reference selection and still-photo matching flow | Alongside matching | Deliberate reference selection, one query photo, uncertain/unsupported outcomes, retry and unrestricted continuation. Test on actual Android and iPhone devices before claiming mobile reliability. |

These are targeted preparation or feature requirements. They do not justify adding learner accounts, points, quizzes, answer collection, persistent completion, live collaboration, route planning, public discovery, offline support, generated video or music before this research.

Three implementation details require attention later:

1. The operations notes state that removing a draft photo removes its reference, not the stored object. Unpublishing is not deletion. A deletion procedure must reconcile drafts, publications, derived assets, study records, backups and already-issued signed URLs. This review did not verify a participant deletion workflow because none is documented as complete.
2. The handover documents warn that migration history was not synchronized after manual SQL. Verify and repair that history before introducing schema changes. This is a documentary warning, not fresh live database introspection. Never reset live authored data to fix it.
3. The latest save function deletes and reinserts checkpoint rows while preserving their UUID values. New matching descriptors, jobs or study events must not casually depend on cascading checkpoint-row foreign keys. Bind derived artifacts to immutable media identity/content hash and model/preprocessing version; bind requests to checkpoint UUID plus draft/publication revision. The publication table holds the current snapshot, not an archive of every historical output.

Evidence: [operations](../operations.md), [handover](../continuation.md), [save implementation](../../supabase/migrations/202610070005_logical_conflict_status.sql), [publication implementation](../../supabase/migrations/202610060002_publication.sql).

## AI assistance: recommended first scope

One checkpoint at a time:

1. Author provides a learning goal, intended audience, confirmed place facts and desired activity constraints. An explicitly selected real checkpoint photo may be additional context.
2. An authenticated backend verifies ownership and sends only selected, necessary context. Exclude account identities, unrelated drafts, learner location and precise coordinates by default. A place name or author-written description often suffices.
3. The model returns a small structured suggestion for existing fields, plus a short indication of assumptions or facts needing verification.
4. The author can edit, accept, reject or regenerate. Acceptance applies only the chosen changes and checks whether the draft has changed since generation. Nothing saves or publishes itself silently.
5. Existing manual authoring remains available during provider failure, quota exhaustion or rejection.

This is a proposed design direction, not functionality already present. No agent framework, autonomous publishing, vector database or automatic web browsing is needed for this first slice.

A photo can support observable details and location-appropriate activity ideas; it cannot establish a building's date, species, historical story or safety merely from appearance. Use supplied facts and explicit uncertainty, not invented citations. Treat text in photos and author-provided material as data rather than trusted instructions. Structured JSON helps enforce the response shape but does not establish factual correctness. [Gemini structured-output documentation](https://ai.google.dev/gemini-api/docs/structured-output).

Photo understanding is separate from generating new images. Keep synthetic checkpoint reference photos out of the matching workflow. Generated video, songs and other media would be separate product/research work with additional evaluation and cost.

### Provider shortlist, without choosing a study provider

| Candidate | Relevant capability | Cardless/free position | Assessment |
|---|---|---|---|
| Gemini API, for example gemini-3.5-flash-lite | Text/image input and structured text output | Free tier exists; actual access and limits depend on account/model | Plausible development comparison using non-sensitive synthetic/public material, subject to its audience restrictions |
| Local Ollama with a suitable local vision model | Selected-image/text processing and schema-constrained output | No paid API account needed for local inference; hardware and operation still cost resources | Useful local privacy comparison if the computer supports it; not an always-available hosted backend by itself |
| OpenAI API, for example gpt-6-luna | Text/image input and structured text output | This model's API free tier is unsupported | Paid comparison only if the user later changes the no-card/no-billing constraint |

Sources: [Gemini model](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite), [Gemini billing](https://ai.google.dev/gemini-api/docs/billing), [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [Ollama vision](https://docs.ollama.com/capabilities/vision), [Ollama structured output](https://docs.ollama.com/capabilities/structured-outputs), [Ollama FAQ](https://docs.ollama.com/faq), and [official OpenAI model documentation](https://developers.openai.com/api/docs/models/gpt-6-luna).

Provider privacy changes the recommendation:

- Gemini's unpaid terms permit product-improvement use and human review and prohibit submitting sensitive, confidential or personal information. Paid processing has different data-use terms but retains safety logging. Its API-client age restrictions also require checking the intended audience; an adult-only author button is not automatically a resolution for an educational website accessed by minors. Malaysia-based use should not assume the EEA/UK/Swiss exception. [Gemini terms](https://ai.google.dev/gemini-api/terms).
- OpenAI API content is not used for training by default, but abuse-monitoring content may normally be retained for up to 30 days, with exceptions. Endpoint storage and image-processing exceptions matter; store:false is not a universal zero-retention setting. [Official OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data).
- Ollama local-only mode can disable cloud features. Selecting a cloud model through Ollama is a different data flow. A reliable public service would still need an available inference host and appropriate security. [Ollama local-only guidance](https://docs.ollama.com/faq).

Recommendation: compare non-sensitive examples first; do not send participant material to a free hosted model by default. Keep study-provider selection and provider-specific ethics wording open until these choices are agreed. Free does not establish privacy, predictable capacity or fitness for this task.

### Cost illustration, not an authorization or forecast

Checked rates for standard requests on the research date:

| Model | Input per 1M tokens | Output per 1M tokens | Example total |
|---|---:|---:|---:|
| Gemini 3.5 Flash-Lite | USD 0.30 | USD 2.50 | USD 3.10 |
| GPT-6 Luna, short context | USD 0.10 | USD 0.50 | USD 0.70 |

The example is 1,000 requests with exactly 2,000 billed input tokens and 1,000 billed output tokens each. It excludes additional image/hidden reasoning charges beyond those counts, tools, retries, caching, taxes and hosting. Actual images affect billed input. It says nothing about comparative quality, quota or reliability. Paying is only worthwhile if task results and operational/privacy requirements justify it. No billing, card or trial was enabled.

Sources: [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [GPT-6 Luna pricing](https://developers.openai.com/api/docs/models/gpt-6-luna). Recheck exact models, prices, terms and account access before implementation.

### AI experiment to propose next

Prepare 15 to 20 synthetic/public checkpoint briefs, including sparse facts, a misleading photo, missing context, indoor/outdoor examples and different activity constraints. Use the same inputs across candidates. Assess factual grounding, relevance, author editing effort, response-schema validity, failures, latency and billed usage. Include repeated trials to expose variation. A smaller provider test is development work, not the participant authoring study or evidence of improved learner attainment.

## Checkpoint image matching: define the task correctly

The question is whether the query shows the same specific physical checkpoint, not just the same object category. Two different benches or similar building entrances can look alike. Start by checking the checkpoint the learner has already selected; searching every checkpoint and choosing one is a separate, harder retrieval task.

| Approach | Why test it | Main limitations | Initial position |
|---|---|---|---|
| ORB local features, descriptor matching and geometric verification | Compares corresponding visual details; inspectable matches, no learned-model/API requirement | Low texture, repeated patterns, blur, viewpoint/light changes and insufficient overlap | First baseline |
| DINOv2-S visual embeddings | Pretrained features are a practical alternative for scene comparison | Similar-looking physical places may still get high similarity; model download, memory and phone speed must be measured | Second baseline |
| CLIP-style embeddings | Useful semantic image representation | Same category is not the same instance; in-domain evaluation remains necessary | Optional extra comparison, not the initial default |
| Multimodal API comparison | Can explain visible similarities | External transfer, variability, latency/quota/cost and no demonstrated checkpoint accuracy | Defer as the primary judge |

[OpenCV matching](https://docs.opencv.org/4.10.0/dc/dc3/tutorial_py_matcher.html) and [homography examples](https://docs.opencv.org/4.13.0/d1/de0/tutorial_py_feature_homography.html) support the classical baseline. A homography fits a plane or particular camera motion, not arbitrary three-dimensional scene geometry: [OpenCV explanation](https://docs.opencv.org/4.13.0/d9/dab/tutorial_homography.html). The official [OpenCV.js export configuration](https://raw.githubusercontent.com/opencv/opencv/4.x/platforms/js/opencv_js.config.py) includes ORB, descriptor matching and findHomography; pin and inspect the selected build instead of assuming every distribution has identical exports.

The upstream [DINOv2 model card](https://raw.githubusercontent.com/facebookresearch/dinov2/main/MODEL_CARD.md) documents image-retrieval use and Apache-2.0 licensing. A [Transformers.js-ready DINOv2-S conversion](https://huggingface.co/Xenova/dinov2-small) is available. This is a practical baseline, not a claim that DINOv2 is the latest model. CLIP's own [model card](https://github.com/openai/CLIP/blob/main/model-card.md) documents limitations requiring task-specific evaluation.

### Browser-local processing is worth testing

A browser worker could compare the selected query against authorized published reference photos and discard the query afterwards. This can avoid uploading the learner's photo to an AI API. Model/runtime downloads and fetching the reference photos still use the network; this is not a claim that the app has no external services. Self-host and pin assets where feasible, and disable unintended remote model loading. [Transformers.js settings](https://huggingface.co/docs/transformers.js/en/custom_usage).

[ONNX Runtime Web](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) provides a browser inference path, while [Transformers.js WebGPU documentation](https://huggingface.co/docs/transformers.js/guides/webgpu) explicitly notes browser/device variability. No Android/iPhone inference latency or success rate has been measured here. Lazy loading, cancellation and unsupported-device fallback belong in the proposed probe.

Heavy visual inference should not simply be added to the existing photo Edge Function. Hosted Supabase Edge Functions currently document 256 MB memory and 2 seconds CPU per request. An authenticated remote-AI proxy is a different workload from hosting a visual model. [Supabase runtime limits](https://supabase.com/docs/guides/functions/limits).

For capture, start with one still image using file selection or the OS camera chooser. The HTML capture hint is browser-dependent. Current camera=() policy would matter for live getUserMedia, but does not establish that OS camera selection through an input is blocked. A permission-policy change is needed only if that live-camera approach is chosen. [HTML capture documentation](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/capture).

### Field feasibility experiment to propose next

Planning quantities below are practical starting points, not a statistical power calculation or promised accuracy:

1. Select 8 to 12 real checkpoints, including detailed signs/facades, indoor objects, low-texture greenery/plain objects and visually similar neighbours.
2. Use approximately three deliberately chosen reference views per checkpoint, within the five-photo cap. The existing tiny/synthetic upload fixtures test application flow, not recognition accuracy.
3. Capture around ten genuinely fresh positive queries per checkpoint across separate sessions and two different phones where possible. Vary light, angle, distance and partial obstruction.
4. Add a comparable collection of hard negatives and unknown scenes: similar benches/entrances, neighbouring checkpoints and entirely unrelated locations.
5. Give every evaluated checkpoint a fixed reference set. Use calibration queries to choose thresholds, then freeze them before evaluating separate test capture sessions. For claims about unseen checkpoints, use disjoint calibration and test checkpoint sets, while still supplying each test checkpoint with its own reference photos. Never reuse a test query or its augmented copies in calibration, and do not treat augmented reference copies as independent field queries.
6. Compare the same reference/query pairs across ORB and DINOv2-S. Try a hybrid only if evidence justifies the extra complexity.
7. Report false acceptance of wrong places, true-match acceptance, uncertainty/fallback rate, per-checkpoint performance, retries, cold download/startup and warm inference time on actual phones.
8. Calibrate an uncertainty region. A cosine score is not a probability; do not invent a universal 80-percent cutoff or convert scores into unsupported confidence percentages.

Suggested interaction: likely match, uncertain, or no reliable match; offer retry and continue in every case. Use these labels only after calibration supports them. Unsupported devices, denied permission and provider/model failures retain the current content/navigation.

A screenshot or printed reference can fool image matching. Even a newly captured image is not proof of physical attendance. Do not use this feature as a security check, compulsory unlock or location certification. Learner-photo retention for research is a separate consent/storage decision, even if inference is local. Temporal appearance changes are an established difficulty in [visual-localization benchmarks](https://www.visuallocalization.net/datasets/).

## Recommended next research order

1. Keep the manual baseline stable and review Navien's workflow feedback as it arrives.
2. Define the image-pair dataset and perform a small separate matching benchmark; do not integrate an untested matcher into the website first.
3. Run the AI brief comparison using non-sensitive examples, with provider data-use restrictions respected.
4. Select provider/model and matching approach based on measured results, intended participants, privacy and hosting feasibility.
5. Agree the targeted designs and implementation sequence. Before participant sessions, settle ethics/storage/retention/deletion and minimal measurement needs with Dr Marina.

The next useful evidence is a measured comparison on representative inputs, not another visual redesign or a larger feature list. No external service or model is selected by this report.
