# Learner and authoring journeys: 15 November 2026

Locreation is live at [locreation.pages.dev](https://locreation.pages.dev). The previous [website address](https://fyp-educational-tours.pages.dev) serves the same update, preserving existing shared links.

## Delivered behavior

- The learner introduction explains the experience and provides Start experience. Long authored introductions can be expanded.
- Checkpoint titles, written location guidance, map access and location photos stay available from the start.
- The explanation, learning illustrations and activity start concealed. A successful local photo comparison or the always-available Unlock anyway reveals identical content.
- Public reveals persist through navigation and reload using this tab's session storage, scoped to share ID and publication revision. Private previews keep separate in-memory state.
- Checkpoints remain freely selectable regardless of reveal state, GPS, suggested order or failed services. Reaching the final suggested checkpoint offers Back to overview without claiming completion or attendance.
- Selecting a checkpoint focuses its title. Manual unlock moves focus to the reading content. Opening comparison focuses the photo chooser.
- Comparison feedback distinguishes visual similarities, an unconfirmed match and processing errors. The unconfirmed wording does not imply that a learner is at the wrong place.
- The author editor groups public experience details, checkpoint guidance/content and private brief/AI sources. Suggestions are grouped by experience and checkpoint. Apply saves selected text to the private draft; publication remains separate.
- A confirmed existing save-status defect was fixed: returned JSON object-key order no longer produces false unsaved-source warnings. Checkpoint and photo array order still matters.

The content reveal is presentation behavior for already-public content, not a confidentiality boundary. No points, scores, attendance, answer collection, analytics or progression restrictions were added.

## Campus example

[Campus colours and landmarks](https://locreation.pages.dev/author/tours/58cb59f5-efcb-4e89-9b62-15452bd8574d) is saved as a separate private draft in the author's existing account. It contains Trent Building, Blue Building and Red Building, with directions, explanations, observation activities and private source notes. Audience, goal and tone are saved; duration remains unset.

The [source notes](examples/nottingham-malaysia-campus.md) explain the official evidence and older Blue/Red block identification. [Content and private context](examples/nottingham-malaysia-campus.json) are also saved in the repository. The JSON is reference material, not an import feature.

The author will add their own photos. All three coordinates remain unset until the author chooses exact public viewing points. Confirm the Blue and Red block/entrance choices and check the directions on site before publication. This draft has not been published.

## Verification

- 129 app checks passed, including reveal isolation, reload persistence, manual fallback, keyboard focus, source saves, concurrent edits and preserved array order.
- 13 local Chrome checks passed at desktop and phone widths, including real OpenCV operations, query-photo normalization, cancellation, local-only requests, selective AI Apply and preview preservation. AI responses were mocked.
- On each hosted origin, 13 scenarios passed initially. Six photo expectations still assumed the published portrait illustration was immediately visible. Live public data confirmed its illustration role. Those six scenarios passed after updating them to unlock first. All19 applicable hosted scenarios are therefore covered on each origin; one duplicate tablet scenario remains intentionally skipped.
- Hosted coverage includes public reload, signed-out author redirection, unknown links, matching success and manual reveal, map attribution, denied GPS, blocked map requests, failed photo signing and unrestricted checkpoint navigation.
- The real author account saved the new private campus draft. After deployment, a further private-source save reported Draft saved, reopened cleanly and retained the three checkpoints and source text.
- Phone and desktop screens were inspected, followed by a bounded confirmation after focus changes. One mechanical interface check returned no findings.
- Lint, TypeScript, configuration checks and the production build passed. The existing large-bundle warning remains.

Database/server code, schema, storage policies and the matching algorithm were unchanged. Existing database/Edge suites were not rerun for this frontend release. No live Gemini generation was needed. A physical-phone matching check and real-location accuracy testing remain outstanding, along with the separate participant-study data arrangements.

Private logs and test artifacts are under .private/interview-ux. Selected screenshots are copied to .private/interview-ux/evidence. No keys or sign-in tokens were saved there.

## Release record

- Branch: feat/interview-journeys.
- Feature source: a13d9d6. Save/focus correction and deployed source: 5be7faf.
- Locreation production deployment: 9c248540.
- Retained-address production deployment: 12d629df.
- Photo comparison is enabled in the release build.
- The existing Cloudflare sign-in was renewed by the author using the same account with account/profile read and Pages deployment access.
- No backend deployment, authentication-destination change, API key, billing, card, paid trial, Git push or merge was introduced.

The hosted [fictional matching example](https://locreation.pages.dev/t/5539d358-aec5-41a6-b6e4-8b5b8cf39daa) remains available for software checks while the campus references are being prepared.
