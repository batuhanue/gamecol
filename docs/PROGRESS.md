# Ludex 1.1 — checkpoint ledger

## Package 0 — recovery (2026-12-11)
- Active branch: `feature/ludex-revision-1-1`. Previous feature checkpoint `0a6b9b5f9ab95d444bda78de63fd916f3166babd` retained; main `ceadfa76c9cf295730b89fd5b50746f691902d52` untouched. Local recovery tag `baseline-ludex-1.0`.
- Git remote verified. No uncommitted prior changes. Prior revision preview `dpl_HQFwMoqkfm2bwoYaETyQi8fbUJLL` READY. Production latest observed `dpl_RJBKgL3EQhYiXf8ZxSvB767odqsU` READY on main.
- Baseline revalidation: 10 existing unit/embedded PostgreSQL tests PASS, typecheck PASS, build PASS. Previous original 13 tests were verified at the preceding checkpoint; current 8 browser tests still to rerun.
- Neon Marketplace resource `neon-erin-forest`, Frankfurt, free, connected to Preview and Production. Env metadata (names only): DATABASE_URL, DATABASE_URL_UNPOOLED, IGDB_CLIENT_ID, IGDB_CLIENT_SECRET, STEAMGRIDDB_API_KEY, NEON_AUTH_BASE_URL, NEON_AUTH_JWKS_URL present. Missing OWNER_PASSWORD_HASH, SESSION_SECRET.
- Read-only preview build probe (`scripts/probe-services.mjs`) executes fixed catalog queries and SELECT-only database checks; does not print secrets, personal rows or connection URLs. No production migration or write. Actual environment separation not yet proven.
- Previous 1.0 source recovered: normalized schema migration 001, archive entries, ceremony and Best for Me models, UI prototype. SQL v0 bug no longer in revision path; need extended regressions. No confirmed live migrations.
- Official references: https://api-docs.igdb.com/ (application credentials, cache permitted, attribution); https://neon.com/docs/guides/vercel-managed-integration (preview branch support, verify actual setting); https://www.steamgriddb.com/api/v2 (assets API). SteamGridDB artwork is linked, no blanket license claim.
- Next: reliability, local draft recovery, archive/re-add, actual probe result; then service integration. Qore reference HEAD `50ce3f9c363000eadbbe2d3fe63dc29e19566fc2` retrieved read-only.
