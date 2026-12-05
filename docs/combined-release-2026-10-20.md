# Combined release evidence, 20 October 2026

## Result

AI authoring and optional photo comparison are deployed at https://locreation.pages.dev and https://fyp-educational-tours.pages.dev. The source remains on feat/ai-authoring-photo-matching in the requested checkout. No push, merge, billing, trial or paid API test was performed.

Final compatible frontend deployments: ea8cd791.locreation.pages.dev and 80ddf953.fyp-educational-tours.pages.dev. They include the live timestamp correction and matching enabled. Generation was redeployed after the selected-field schema correction in commit9de4990. Final documentation changes do not alter the deployed bundle.

The rollout first applied AI storage/RPCs and deployed a disabled generation function, then deployed compatible readers with matching false at both origins (8d2ac822 and471ffeaf). Old three-field photo saves and existing links passed at both origins before the matching migration. Matching-enabled builds followed (9011cba4 and810e4247), then the timestamp correction updated both origins to the final IDs above.

## Verification

- 117 app tests,33 database tests,27 server tests,10 backup/report tests and13 local Chrome checks pass. Lint, typecheck, configuration and production build pass. The existing large-bundle warning remains; no performance benchmark is claimed.
- Local AI browser tests mock backend/provider. The matching fixtures run actual pinned OpenCV/WASM. Both1440px and390px flows pass; a single UI detector scan returned no findings.
- Live Gemini 3.5 Flash-Lite, prompt experience-v1, accepted a selected invented JPEG plus fictional text. Whole generation returned ten suggestions, using1567 input/468 output tokens. A successful selected-introduction regeneration used1466 input/107 output tokens. Eight other generated text values and an unrequested local title edit survived. Edited Apply and reload passed.
- Before explicit publication, live database evidence showed revision8, no publication, no remaining proposal, one Apply receipt, the same checkpoint order/IDs, unchanged0,0 test pins and the same selected reference asset.
- Seven real overlapping/anonymous authoring checks and five authenticated foreign-resource denials passed. They used synthetic proposals and real hosted RPCs through a private localhost harness, not Gemini, and did not measure every SQL lock ordering or backend connection IDs. Safe reports are ignored .private/authoring-report.json and .private/authoring-foreign-report.json.
- Stale scoped source was rejected before quota/provider dispatch. Exact-origin missing-session generation returned401; a lookalike origin returned403.
- Old payload omission preserved the matching reference. An unpublished private opt-out left the publication unchanged. A published opt-out hid comparison while retaining navigation. The final fictional demo is opted in, publication revision3, share5539d358-aec5-41a6-b6e4-8b5b8cf39daa. Signing revision1 returned409 publication_changed with no URLs.
- Final full hosted suites passed19 checks at each origin with one intentionally skipped duplicate tablet test per run. Both origins retain old shared URLs.

## Review and release corrections

One fresh whole-branch review by GPT-6 Astra found two Important issues, no Critical/Minor findings. Four failing regressions demonstrated lost typing/source notes when an Apply receipt returned a remotely deleted checkpoint, and stale whole-context rebasing that could overwrite unrelated notes. Independent field merges and explicit recoverable conflicts fixed both; full suites passed. No re-review was dispatched.

The first live prepare exposed a PostgreSQL offset timestamp rejected by a Z-only client parser. It stopped before a provider call. Two RED-to-GREEN tests added offset support and safe user-facing error text. Rechecking the same preparation correctly returned expired without generating twice.

One scoped provider reply was rejected as invalid. The prior proposal, source and local review edits remained intact. Its exact invalidity was deliberately not logged. Inspection separately found the response schema allowed fields/labels/reorder that validation would reject. A failing regression tightened those constraints and text bounds; the schema now participates in the fingerprint. Server validation stayed strict, and the next explicit scoped request succeeded. Failed model calls may consume provider quota even when no token usage is recorded locally.

## Migration history and backups

The five original effects were proven from all relevant live table/column/constraint/index/policy/function definitions and privileges before recording baseline versions. No baseline SQL was replayed. Final migration history matches the seven local files. The connector assigned new timestamps when applying each forward migration; supported history-repair commands aligned only those records with reviewed local filenames. An expired connector request and transient database/Cloudflare connection failures were read back before retrying.

Baseline backup:13 tours,22 checkpoints,four publications,five processed JPEGs. Post-AI backup, before the final demo publication/opt-out checks:20 tours,30 checkpoints,four publications,six media records; six authoring contexts,eight AI requests,one synthetic proposal,five quota counters,four Apply receipts. All ready JPEGs, hashes, stable source rereads and exact-value local restores pass. Backups include migration sources, not credentials/auth accounts/original photos. Hosted disaster restoration is untested. Later demo-only metadata/publication changes postdate the post-AI backup.

## Advisor notices reviewed

RLS-without-policy notices are intentional deny-all tables behind checked RPCs. The anonymous definer is get_public_tour; authenticated definers are deliberate owner-checked RPCs, with real foreign denials and private-table grants revoked. These notices are not a claim of a clean penetration test. [RLS notice](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [anonymous definer](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [authenticated definers](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).

The leaked-password warning concerns password authentication; this prototype remains Google-only. No password-provider or paid setting was enabled. [Password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)

Four informational uncovered foreign keys remain, three on new private operational records and one existing media owner key. They are deferred performance tuning for the current small prototype, not an authorization failure. [Index guidance](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys)

## Limits

Gemini is enabled only for the confirmed adult development owner, using non-sensitive examples. The key stays server-side and is absent from the built website/source. No participant-study approval is implied; study provider/storage/access/retention remain unsettled. Matching query images remain local; references are stored on Supabase. Photos expressly selected for AI are sent to Gemini; account details, internal IDs and exact pin coordinates are excluded from the serialized model source, but words/pictures can still reveal personal information.

Synthetic matching results are mechanics evidence. Physical-phone camera chooser, memory support and real-location accuracy remain unverified. The official runtime has substantial memory requirements; unsupported/timeout behavior remains optional and never gates access. Retention of private contexts/proposals/backups is not settled participant-data retention. Backups do not disappear when operational records expire.

See trying-ai-and-photo-matching.md and evaluation-ai-budget.md.
