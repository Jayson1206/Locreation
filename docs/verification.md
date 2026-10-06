# Verification evidence

Status: foundation in progress, not a completed release.

## Executed on 6 October 2026

- 31 unit/UI tests passed: content validation, unrestricted checkpoint selection, plain-text rendering, authentication errors/return paths, delayed save protection, explicit saving, failure recovery and private preview.
- Four local PostgreSQL integration tests passed using PGlite: author ownership, direct-write denial, invalid payload rollback, revision conflicts, stable public snapshots, draft isolation and unpublish/republish.
- These database tests run the actual migration SQL with local test roles. They do not establish Google OAuth, hosted network concurrency or real-phone behaviour.
- TypeScript check, lint and production build passed for the first authoring slice. Build currently warns about the application bundle size; route splitting is pending.
- Core and publication migrations applied successfully to Supabase project `uxyejxmhhtwalfhqzuac` through its SQL editor.
- Live anonymous API checks: unknown public link returns 200/null; raw draft table and private draft function both return permission denied (401).
- npm audit: zero reported vulnerabilities after pinning MapLibre 6.4.1 and the deployment tool's Sharp dependency to 0.35.5.

## Pending

- Google credentials saved in Supabase and a successful real sign-in.
- Cloudflare Pages deployment and deep-link refresh.
- Save/publish/view with two real Google identities, two browser sessions and a second physical device.
- Photos, full checkpoint ordering and guidance maps.
- Hosted media/race tests, phone checks, quota/failure checks and operational backup/restore.
- Final independent review and full-release verification.

No hosted success path, actual-phone result or performance claim is inferred from the local tests.
