# Fresh educational-tour prototype design

Date: 5 October 2026, Malaysia time
Status: conversational design approved; written specification awaiting review
Repository: C:/Users/User/Downloads/Github/FinalYearProject

## Purpose and agreed scope

Build a fresh FYP prototype that demonstrates the complete manual educational-tour workflow. An author creates a tour, publishes a reviewed version, and a separate learner opens an internet link on a phone, answers checkpoint activities and finishes the tour. The user selected shared internet access rather than a same-Wi-Fi demonstration. Tour Studio remains an experiment and supplies no application code, copied interface or database migrations for this build.

The first milestone includes author accounts, saved tour drafts, photographs, contextual inputs, manual content editing, explicit review, stable publications and persisted learner progress. AI suggestions and image-based checkpoint verification follow in later milestones. The campus topic remains provisional; example tours must be marked as demonstration content.

## Selected approach

Use Next.js App Router, React and TypeScript for one responsive application. Supabase supplies PostgreSQL, email/password author authentication, anonymous learner identities and private photograph storage. Deploy the app to Vercel over HTTPS. Keep application source, setup scripts, tests and documentation in the repository root.

A separate React/Python service would add another deployment before visual matching needs it. Browser-local storage cannot satisfy the agreed shared internet workflow. The selected stack gives the first prototype a shared backend and a path to later server-side AI requests.

## Author workflow

1. Sign up, confirm the author account when required, sign in and see owned tours.
2. Create a draft with a title, intended audience and educational intentions.
3. Add, edit, reorder and remove checkpoints. Each checkpoint has a stable ID, a name, location instructions, a reference photograph, observations, supplied facts, a learning objective, an explanation and one short-text activity question. No map or GPS permission is required.
4. Save explicitly. Show unsaved, saving, saved and failed states. Failed saves preserve the entered text. Warn before leaving unsaved edits. Saved drafts remain available after reload and when the same author signs in on another device.
5. Preview the learner content, review the complete tour and confirm factual accuracy, objective alignment, meaningful use of the place and practical instructions.
6. Publish the current saved version with that explicit review confirmation. Publication is unavailable while the editor has unsaved changes. Show the actual learner URL with copy feedback and recover previous published links after reload.

A final tour review is sufficient for this milestone. Editing a draft requires a fresh review before publishing a new version. It does not change existing learner links.

## Learner workflow

A public tour URL shows the published title, introduction and ordered checkpoint list. Starting creates or restores a participation record for the current browser identity. Registered authors can participate without losing their author login.

Each checkpoint displays location instructions and an explicit manual action labelled "Open checkpoint activity". Explain that this prototype uses manual access and does not verify a landmark photograph. Learners may visit checkpoints in any order. Opening an activity reveals its reference photo, explanation and question. Manual access is a user flow, not a security boundary hiding public published content.

Save each answer to the shared backend and show saved/error feedback. A failed save preserves input. Reload restores saved progress. Completion requires a non-empty saved answer for every checkpoint. Completed participation is read-only. Show answered/total progress and a completion summary.

Learner identity resumes in the same browser. Recovery after clearing cookies or moving to another phone is outside this milestone. No learner sign-up is required.

## Data and service boundaries

Use four focused database entities:

- Tours: author ID, saved draft content, revision and update time. Checkpoints form an ordered array within the draft content.
- Photos: author ID, unique private storage key and validated image metadata. Uploaded objects are immutable so existing publications retain their photographs.
- Publications: tour ID, source revision, publication/review time, unguessable share ID and a frozen snapshot of reviewed content. Publishing the same saved revision returns the existing publication.
- Participations: publication ID, participant identity, saved answers keyed by checkpoint ID, manually opened checkpoint IDs, start time, state and completion time. One record exists per participant and publication.

Application validation checks bounded text, unique checkpoint IDs and owned photo references. Server operations and database policies verify identities rather than accepting an owner ID supplied by the browser. Anonymous identities cannot create or edit tours. Drafts and participation records are private to their owners. Published content is readable through its share link. Public responses exclude author IDs, other learners' answers and private storage credentials.

Draft saves use the expected revision to reject conflicting edits without overwriting the user's input. Publishing atomically validates and snapshots that saved revision. Answer save and completion operations serialize changes so answers cannot change after completion. Use narrow database operations for those boundaries; do not add a general operation-receipt framework, study dashboard or event collection subsystem.

Photos support JPEG, PNG and WebP. Browser preparation may resize a selected photograph before sending it. Limit incoming server uploads to 4 MiB, decode and validate the actual image, and save a re-encoded image under a unique key. Corrupt or unsupported files fail clearly. Sign private photo URLs only for an owned draft or a referenced publication. Upload failure must not replace a previously saved photo.

Use the Supabase SSR cookie integration with verified authentication. Keep secret keys server-only. Do not cache authenticated responses across users. Display configuration, unavailable-link and expired-login errors clearly without inventing successful saves or substituting a browser-only backend.

## Interface direction

Five principal surfaces: authentication, author tour list, checkpoint editor, review/publication and learner player. Use plain educational wording, visible labels, keyboard focus, readable text and touch controls. The author editor has tour context, checkpoint navigation and an active checkpoint form. Wide layouts can place navigation beside the form; phones stack it above the form. The learner view emphasizes the current checkpoint and answer rather than authoring controls.

Use text for loading, saved, failed, unsaved and completed states. Keep validation messages near relevant fields and retain edits during retries. Use neutral branding "Educational Tours" until the user chooses a name. No invented campus facts or decorative statistics.

## Verification and definition of working

1. Local checks cover validation, conflicting draft saves, publication snapshots, photo validation, response isolation and completion rules. Run lint, TypeScript and a production build.
2. A real Supabase integration check establishes author/anonymous authentication, ownership policies, private photo upload and authorized photo delivery. Mocked clients or local SQL alone do not establish this result.
3. A production-server browser test signs in an author, creates and reviews a two-checkpoint demonstration, uploads photos, publishes it, and completes it in a separate mobile-size learner browser. Reload both draft and learner progress; retain the old publication after editing its draft; verify a second learner cannot read the first learner's answers. Test a saved draft edit by the same author in a second mobile-size browser.
4. Deploy a reachable HTTPS app and verify the workflow on that deployment. When a physical phone is available, separately check file/camera selection, shared-link participation and reload. Mobile-size browser tests do not establish physical-device behavior.

Report executed checks separately from pending account setup, deployment or device checks. Hosted credentials, provider login and a phone may require user participation. Finish independent implementation and checks while those inputs are pending.

## Later milestones

Add editable context-aware AI suggestions to the same editor, preserving manual mode. Run a landmark-matching feasibility probe before integrating image verification. Then add the timing and outcome records required for the approved authoring comparison and field evaluation. Scoring, AR, native apps, offline operation, collaboration and a research-management dashboard are outside this first prototype.

## Official implementation references

- https://supabase.com/docs/guides/getting-started/quickstarts/nextjs
- https://supabase.com/docs/guides/auth/server-side/creating-a-client
- https://supabase.com/docs/guides/auth/auth-anonymous
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/storage/buckets/fundamentals
- https://nextjs.org/docs/app/getting-started/deploying
