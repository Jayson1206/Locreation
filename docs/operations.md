# Operations

Use the existing Free accounts. No scheduled continuation, monitor or keep-alive is configured.

## Before a demonstration

1. Open the Supabase dashboard and resume the project if paused.
2. Check Supabase Storage/egress/function usage and MapTiler's request allowance.
3. Open a published link signed out, verify the photo, map and text, then jump directly to the final checkpoint.
4. Sign in with Google and verify a small draft save. Keep demonstrations separate from private personal tours.
5. Take a verified application backup.

If a service fails, show its real error. Map/GPS/photo failures leave checkpoint text and unrestricted navigation available. Database failures never replace authored content with samples.

## Free limits and upgrade value

Checked 7 October 2026 against official provider documentation:

| Service | Current Free boundary | When an upgrade becomes useful |
|---|---|---|
| Supabase | 500 MB database,1 GB Storage,5 GB egress,50,000 monthly active users,500,000 Edge invocations; may pause after one inactive week | Pro starts at USD 25/month and adds larger allowances, daily backups and no inactivity pause. Consider it for a public deployment beyond the prototype. |
| Cloudflare Pages | 500 builds/month,20,000 files and 25 MiB per asset on Free | The static website is within these limits. No upgrade is needed for this prototype. |
| MapTiler | 100,000 API requests/month for direct MapLibre use | Upgrade when real map usage reaches the allowance. Review the current dashboard price then; SDK map-session accounting does not apply to this renderer. |

Sources: [Supabase pricing](https://supabase.com/pricing), [Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [MapTiler pricing](https://www.maptiler.com/cloud/pricing/), [request accounting](https://docs.maptiler.com/guides/account/sessions-vs-requests/).

These limits may change. Do not enable billing, add a card or start a trial without the user's instruction. Maintain MapTiler/OpenStreetMap attribution and the MapTiler logo. The map key is browser-visible and restricted by origin.

## Backup

```powershell
npm.cmd run backup -- --output .private/backups/<unique-name>
npm.cmd run verify:backup -- .private/backups/<unique-name>
```

The CLI must already be logged in. Output must be a new directory below .private/backups, which is ignored. Existing directories are never overwritten. A failed export stays incomplete and has no complete manifest; retry under a new name.

One SQL statement snapshots tours, checkpoints, publications and media_assets. All ready processed JPEGs are downloaded, including unreferenced ready assets. Pending/failed rows are recorded without claiming their bytes exist. Versioned migration files, counts, byte sizes and SHA256 hashes are included. The source is read again to detect changes during copying, and one source photo is independently downloaded again for a hash comparison.

No OAuth secrets, account tokens, auth sessions, service keys or original full-resolution photos are exported. Only processed JPEGs exist in Storage. The backup contains private authored content, including any checkpoint coordinates, so keep the directory private.

verify:backup checks file hashes and reconstructs application tables in a local PGlite database with stub auth users. This verifies application-data roundtrip only. It is not a hosted restore or a complete Supabase account backup. Supabase database backups do not include Storage object bytes. [Backup documentation](https://supabase.com/docs/guides/platform/backups).

Restore only into a separate empty development project: apply the bundled migrations; configure Google and the two Edge Functions; have authors sign in; explicitly review a mapping from old owner UUIDs to new auth UUIDs; import tours, checkpoints, publications and media records in dependency order; upload JPEGs under their original object keys. Preserve tour/checkpoint/asset/share IDs, keep publications unpublished initially, then verify counts, hashes, ownership and signed-out viewing before publication. Do not overwrite the live project. A real hosted restore has not been exercised.

Windows CLI 2.119 interprets drive-letter absolute download destinations as URL schemes. The backup resolves and validates absolute targets, but passes a relative path to the CLI. This is intentional.

## Scoped test cleanup

```powershell
node.exe scripts/cleanup-test-fixtures.mjs --manifest .private/concurrency-report.json
```

Dry run is the default. The script accepts only this project's run-scoped API-race fixtures, explicitly marked testFixture=true, with exact recorded UUID/title pairs. It rejects duplicates, unrelated IDs, renamed tours and any tour with media. --execute repeats those checks under parent locks before deleting only the listed text-only fixtures. Use it only after reviewing the dry run and taking a backup. Keep the published viewer fixtures for repeatable smoke tests. Do not remove the user's phone-authored tour or photos.

## Upload reconciliation

There is no automatic object deletion. Removing a draft photo only removes its reference. It must not delete a photo still used by a published snapshot. Signed URLs last 15 minutes; an already-issued URL may remain readable after unpublish until it expires. New signing checks the exact current revision and membership, and stale requests return publication_changed.

Uploads use an exclusive claim, stable upload ID for retries and a server-generated attempt/object key. A pending claim has a 10-minute retry lease. Review failed/pending and unreferenced assets manually against both drafts and current publications. Back up first. Never bulk-delete a bucket. An uncertain finalization preserves the object/claim until readback can determine whether it committed. Late failed attempts cannot finalize a newer claim. The initial fixture upload produced an unreferenced ready photo, which has been preserved and backed up.

## Conflict and failure recovery

If another tab saved first, copy/download local recovered edits before reloading the saved draft. Normal application conflicts use PT409, preserving named error messages. Do not use custom 40001 for revision_conflict, publication_changed or claim_lost: it can cause PostgREST to retry indefinitely. [Supabase explanation](https://supabase.com/docs/guides/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions-77326b).

A recovery copy belongs to the current browser tab. Copy the selectable published link if clipboard access fails. If photo access expires, Reload photos re-signs only the matching live snapshot; a changed publication requires a page reload. GPS runs only after Show my location, is kept in memory and is not stored or tracked in the background.

## AI and matching operations

Private authoring contexts and the latest proposal are separate from published TourContent. Apply explicitly changes selected private draft text and optionally order; publication is a separate operation. Context-only saves advance contextRevision, not the public draft revision. Apply consumes the entire proposal. Dismissal/replacement removes the latest proposal; tour deletion cascades private tour records.

An independent Apply receipt supports identical retries for 24 hours from Apply, returns the original appliedRevision and the current owned bundle, and rejects changed selection input. Prepared/request metadata expires after 24 hours; bounded opportunistic cleanup occurs during preparation, rather than a guaranteed scheduled deletion job. A generated proposal remains until Apply, dismissal, replacement or tour deletion. Daily quota counters expire after two days. This operational lifecycle is not an approved participant-data retention policy.

Backup format2 includes all four public application tables plus private.tour_authoring_contexts, tour_ai_requests, tour_ai_proposals, ai_usage_counters and tour_ai_apply_receipts when all five exist. It aborts on a partial AI schema. Format1 remains readable. Restore verification checks record values and file hashes in a local database, excluding auth accounts/secrets/original photos. Bundled migration files are source material, not proof of applied history. Hosted restore is not demonstrated and must not automatically resume restored running requests.

Disable AI with an empty AI_DEVELOPMENT_AUTHOR_IDS value, preserving drafts and manual editing. Disable matching with a false frontend switch on both origins, preserving stored reference flags. Do not replay baseline migrations, reset the database or reverse migrations by dropping authored data. Older open tabs need refresh.

Matching query photos stay in worker memory and a temporary browser preview URL. Cancel, retry, checkpoint/revision changes and exit terminate work and clear temporary data. Nothing is stored as attendance. Reference signing uses exact publication revision and photo membership; publication_changed requires reload. Matching needs a supported Worker, createImageBitmap, OffscreenCanvas and WASM environment. The official runtime has substantial memory requirements, so a clear optional failure is expected on unsupported devices.
