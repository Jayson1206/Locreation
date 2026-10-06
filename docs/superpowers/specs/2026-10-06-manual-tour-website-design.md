# Manual educational-tour website: approved design

Date: 6 October 2026, Malaysia time
Status: approved by the user on 6 October 2026. Product implementation has not started in this planning session.

## 1. Outcome and completion boundary

Build a fresh hosted website where multiple authors create educational tours manually and learners view published tours without signing in. An author can create, save, preview and publish a tour; a learner can open its link on another device, use a map and descriptions to find checkpoints, and read every checkpoint freely.

The first release is a tour viewer with optional activity prompts. It does not collect answers, assess learning, verify visits or record learner completion. Reaching the finish checkpoint means viewing the final checkpoint, not proving physical attendance.

The work must include a functioning hosted deployment. A local build or visual mockup alone does not meet the completion boundary.

Existing implementation files, earlier planning documents, proposal materials and sources remain intact. This document defines the new proposed baseline rather than silently amending the older, larger specification. The user selected `C:\Users\User\Downloads\Github\FinalYearProject` as the implementation repository. Put the application at its root when implementation is authorised; keep all new planning documents in that repository.

## 2. Confirmed user requirements

- Multiple authors, each managing their own tours.
- Google sign-in only initially.
- Learners require no account to view a published link.
- Manual checkpoint authoring with photos, written location guidance and map pins.
- Educational explanations, optional supporting images and optional activity questions/tasks.
- An author-defined suggested checkpoint order, with start and finish identified.
- Learners may jump to any checkpoint and revisit checkpoints.
- Neither GPS, distance, location permission nor checkpoint order can deny access to published content.
- Saved edits remain private until Publish or Publish updates.
- A published tour retains its link when updated.
- Free services initially, without linking a payment card. Paid options may be explained but are not authorised.
- No AI assistance or checkpoint image matching in this release.

## 3. Selected services and architecture

The user delegated service selection. Select:

| Responsibility | Choice | Reason |
|---|---|---|
| Application | React, TypeScript and Vite | A browser application fits the editor and viewer without requiring server-rendered pages. |
| Website hosting | Cloudflare Pages Free | Hosts the application files with free static requests; supports a provider subdomain. |
| Identity, shared data and photos | Supabase Free: Auth, PostgreSQL and Storage | Keeps identity, ownership rules, drafts and media in one service. |
| Author login | Google OAuth through Supabase | Implements the selected Google-only sign-in without an application password or email-recovery system. |
| Interactive map | MapTiler Cloud Free with its JavaScript SDK | No card required, with a monthly map-session allowance suitable for intermittent prototype demonstrations. |

Cloudflare serves the website code. Browsers use Supabase's authenticated API to save author data and a restricted public operation to retrieve published content. Supabase enforces permissions and validates publication operations. The map loads from MapTiler; checkpoint text and photos load independently of the basemap.

This is an engineering recommendation for the current scope, not a measured performance comparison or a claim that these services are universally best.

Alternatives considered: Vercel is reasonable for a Next.js server-rendered application, but that architecture is unnecessary for the present viewer. Geoapify's card-free daily quota is viable, but MapTiler's monthly session allowance avoids a daily budget constraining a concentrated demonstration. An all-Cloudflare backend would require more identity/backend integration, and R2 uses a billing subscription. Mapbox's full free allowance requires a payment method. None of these alternatives justifies changing the selected scope now.

## 4. Approved product defaults

These defaults were included in the design reviewed and approved by the user.

### Author screens and content

1. Landing/sign-in screen with Continue with Google.
2. My tours dashboard with title, draft/published status, edit and view/share actions.
3. Tour editor with tour details, ordered checkpoint list and map.
4. Preview using the same content presentation as the public viewer, but available only to the owner for draft content.

A tour has a title and short introduction. A checkpoint has a title, map coordinates, written location guidance, educational explanation, photos with descriptions, and an optional activity prompt. Photos can be labelled as location references or educational illustrations. The first ordered checkpoint is Start and the last is Finish. A one-checkpoint tour is both Start and Finish; multi-checkpoint tours are used for verification.

Allow adding, editing, removing and reordering draft checkpoints. Use up/down controls that work with touch and keyboard. Authors place a pin by selecting the map and can adjust it by dragging or entering coordinates. Every saved coordinate must be a valid latitude/longitude pair.

Use explicit Save draft, with unsaved/saving/saved/error states and a warning when leaving with unsaved edits. Failed saves retain entered content for retry. Plain text with paragraphs is sufficient initially; no rich-text page builder.

Drafts may be incomplete. Publishing requires a title, introduction and at least one checkpoint, with each checkpoint having a title, valid pin, location guidance and explanation. Photos and activity prompts remain optional. No per-checkpoint approval stage is required.

Support desktop and mobile layouts for authors and learners. Accept JPEG, PNG and WebP images; reject unsupported formats with an actionable message. Upload limit: 10 MB per source image and five images per checkpoint. Resize/re-encode images before storage, validate actual formats, and remove embedded metadata from served copies. Do not keep a second full-resolution original in the first release. Verify pin accuracy and photo detail remain usable after processing.

### Learner screens and navigation

The shared link opens a tour overview with introduction, ordered checkpoint list and map. Pins are numbered to match the list. The learner can select any list item or pin and read the corresponding checkpoint. Previous/Next controls follow the suggested order without enforcing it.

Do not draw a straight line between pins as if it were a verified walking path. Automatic route planning and turn-by-turn directions are outside scope. Map pins and written descriptions guide the learner.

An optional Show my location action may display the browser's reported location and accuracy circle. It must be user initiated and its result must not be stored. Denied permission, unavailable GPS or inaccurate readings have no effect on content access.

If map loading fails or its quota is exhausted, show a map-unavailable message while keeping the checkpoint list, text and available photos usable. This does not imply offline support: fresh content still requires a network connection to Supabase.

### Publication behaviour

Publish creates a separate saved public snapshot of the current draft. Publish updates replaces that snapshot atomically at the same share identifier. Public reads never use draft records. A failed publish leaves the previous public snapshot intact.

Readers already viewing a tour keep the loaded snapshot until a reload; do not mix checkpoints from different revisions during a visit. A refreshed page reads the latest published snapshot. This does not create learner accounts or persistent progress records.

Include Unpublish to stop new public reads without deleting the draft. Republish restores the same link. Already downloaded content cannot be recalled. Public links are accessible to anyone holding them, not an authentication mechanism. Omit a public tour directory and request search engines not to index viewer pages.

## 5. Data and access rules

Use a small model: owned tours, ordered draft checkpoints, media records and one current publication per tour. Stable checkpoint identifiers survive reordering. Publication content includes its own ordered checkpoint data and media references.

Author identity comes from the verified Supabase session. PostgreSQL row-level security must prevent authors accessing or editing each other's drafts and media, even through direct API requests. Public users can retrieve only the published projection. No privileged Supabase key or Google client secret may appear in the browser bundle.

Keep media private in Storage. Issue temporary read URLs only to the owner or for media in a currently published tour. A previously issued URL can remain usable until it expires after unpublishing. Published photo references must survive draft editing/removal until publication changes. Never overwrite existing photo objects when replacing images.

Save operations check a draft revision to avoid silently overwriting changes from another tab/device. Publishing validates the current saved revision in one database transaction. This is basic data integrity, not a collaboration feature or a research approval workflow.

## 6. Setup, cost and limits

Target recurring service cost: USD 0 within free allowances. Use the hosting provider's subdomain; no domain purchase is required. No card, paid trial, billing upgrade or artificial activity to defeat inactivity policies is part of this plan.

User-owned setup is required for Cloudflare, Supabase, MapTiler, and a Google Cloud project used only to configure sign-in. Google OAuth requires a consent configuration, client credentials and correct deployed redirect URLs. Use only basic identity/email/profile scopes. Verify that the intended external Google users can sign in; a test limited to the developer account is insufficient. Google branding and audience setup must be checked before public use. Do not start a Google Cloud billing trial for this setup.

Current published limits checked on 6 October 2026:

- Cloudflare Pages: static requests are free/unlimited, with 500 builds per month on Free. This does not grant unlimited database, image-hosting or server-function usage.
- Supabase: 500 MB database, 1 GB file storage, 5 GB uncached and 5 GB cached egress, and 50,000 monthly active users. Free projects may pause after one week of inactivity; automatic database backups are not included. Preserve manual database and media backups before important changes and demonstrations.
- MapTiler: 5,000 map sessions per month using its SDK, with separate API allowances. Required map branding/attribution remains visible. If the free quota is exhausted, the map service pauses until reset or upgrade. Reuse one map instance while selecting checkpoints instead of remounting for every selection.

Potential upgrades, not authorised: Supabase Pro starts at USD 25/month and removes inactivity pausing while adding database backups/capacity. MapTiler Flex starts at USD 30/month with more usage and potential overage charges. A hosting upgrade is not expected to be necessary initially. Prices exclude applicable taxes; reassess only against measured usage or an actual availability need.

No accounts were created and no deployment, geographic map coverage or Google sign-in was verified during this planning session. If an account setup unexpectedly requires billing, stop that setup and report the conflict rather than attaching a card.

## 7. Delivery sequence and verification

1. Establish the hosted foundation first: deployed application, live Google sign-in, isolated author data, one saved tour/checkpoint and a public viewer link. Check a second Google account and another browser/device before expanding the editor.
2. Complete manual authoring: checkpoint editing/reordering, photos, pins, draft saves and previews.
3. Complete publication and navigation: stable links, private unpublished edits, update publication, unpublish, map/list selection and start/finish labels.
4. Verify and hand over: meaningful permission/publication tests, interactive hosted author-to-viewer checks, mobile layout checks, provider configuration/runbook and backup instructions.

Acceptance checks:

- Two Google authors can sign in; author B cannot read or modify author A's draft through either the UI or direct service requests.
- Author A creates a tour with three checkpoints, uploads a photo, pins locations, arranges the order and saves it. Reload restores saved data.
- Preview shows the draft without making it publicly readable.
- A signed-out learner on a different browser/device opens the publication and can select checkpoint 3 before checkpoint 1.
- Start/finish markers and suggested order match the author's ordering.
- Refusing geolocation and simulating map-service failure do not block checkpoint content.
- Draft edits and photo replacements do not change the live tour until Publish updates.
- Publishing updates the same link; partial failures do not expose mixed or incomplete content.
- Unpublish stops new public reads while preserving the author's editable draft.
- Unsaved edits and failed saves are visibly distinguished from successful persistence.
- Google login, image upload and map interaction are checked on an actual phone before reporting physical-device verification. Browser emulation alone must be labelled as such.

## 8. Explicitly deferred

AI generation; image matching; GPS access enforcement; learner accounts; answer submission; scoring; saved learner progress; completion records; research-event exports; per-checkpoint approvals; real-time collaboration; automatic route generation; offline use; native apps; public discovery/search; custom domain purchase; email/password sign-in.

Later features can extend this baseline, but this release does not prebuild their screens, tables or controls. Keep checkpoint content and locations clearly structured so they remain usable later.

## 9. Sources

- Cloudflare pricing: https://www.cloudflare.com/plans/
- Pages static/function pricing: https://developers.cloudflare.com/pages/functions/pricing/
- Pages limits: https://developers.cloudflare.com/pages/platform/limits/
- Vite deployment guide: https://developers.cloudflare.com/pages/framework-guides/deploy-a-vite3-project/
- Supabase pricing: https://supabase.com/pricing
- Supabase Google sign-in: https://supabase.com/docs/guides/auth/social-login/auth-google
- Google Auth configuration: https://support.google.com/cloud/answer/15548748?hl=en
- MapTiler pricing and quota behaviour: https://www.maptiler.com/cloud/pricing/
- Geoapify comparison: https://www.geoapify.com/pricing/
- Mapbox signup comparison: https://docs.mapbox.com/accounts/guides/signup/

