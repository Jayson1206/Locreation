# Pause handover: 7 October 2026

The user asked to pause after the current task. Resume only when the user asks. No scheduled continuation or monitoring was created.

## Work location and branch

All project work is in `C:\Users\User\Downloads\Github\FinalYearProject`, branch `feat/manual-tour-website`.

Implementation commits: `c2c85e6` foundation, `ef4dd5c` Google sign-in, `7f6d0ac` private drafts/publications, `a6afc46` recovery fixes. Later handover commit records this pause.

Preserve the two pre-existing deleted 5 October planning files. They were not staged. No Git remote or push is configured. Do not restore the old Fieldnotes implementation or build a second nested app.

## Services already configured

- Supabase project `uxyejxmhhtwalfhqzuac`, dashboard https://supabase.com/dashboard/project/uxyejxmhhtwalfhqzuac.
- Google Cloud project `solid-pact-510815-p1`, name FYP Educational Tours, OAuth client FYP Tours Web.
- User entered the Google client secret directly into Supabase. Never ask for it in chat or put it in the repository.
- Google callback: `https://uxyejxmhhtwalfhqzuac.supabase.co/auth/v1/callback`.
- Supabase allowed app callbacks: `http://127.0.0.1:5173/auth/callback` and `http://localhost:5173/auth/callback`. Site URL remains the default localhost:3000; change it to the eventual hosted origin.
- One real Google author sign-in succeeded. The user chose the account; do not choose among multiple Google accounts without their direction.
- Core, publication and read-lock migrations 202610060001, 202610060002, 202610060003 were applied through the dashboard SQL editor. A migrations-history repair is still needed before using CLI db push; see setup.md.
- Public .env.local values are present and ignored. No Supabase management token or service-role secret was collected.
- No Cloudflare account readiness or MapTiler key has been confirmed. A Cloudflare dashboard tab was opened, but no account creation, hosting configuration or deployment was performed. No billing, trial or card was enabled.

## Current implementation boundary

Google sign-in, owned dashboard, a minimal single-checkpoint editor, explicit draft saves, raw coordinate validation, recovery, private preview, publish/update/unpublish, stable link and freely accessible public viewer.

This is not the full requested website. The editor still needs multi-checkpoint add/remove/reorder, photos and map pinning. Its manual coordinate inputs are deliberate scaffolding for the first service-path proof.

The real backend workflow was verified from a local frontend, including private draft isolation and public snapshot lifetime. See verification.md. The initial hosted milestone remains incomplete until Pages deployment and a second-device check work.

## Next work, in order

1. Finish free Cloudflare Pages setup with no payment card, deploy this build, add the exact hosted callback to Google/Supabase and validate deep links. Do not create another Supabase or Google project.
2. Confirm the first save/publish/signed-out-view workflow at the hosted origin. Have the user select identities and perform consent as needed. Confirm Google-only backend provider configuration.
3. Resume approved plan Tasks 5 to 7: photos, full checkpoint editor, maps. Existing migration 003 is the draft-read fix, so use a new higher migration version for media.
4. Finish Tasks 8 to 9: two-author isolation, hosted races, phone/layout/accessibility, backup and operations.
5. Complete final independent review and the Impeccable UI finish checks. A foundation review was performed, not a full-release review.

Do not equate mocked/local tests with real OAuth or physical-device evidence. Do not substitute demo content when backend calls fail. Keep source photos/AI/image-matching work outside this milestone until the approved steps are reached.
