# Ludex — Vercel / Neon / catalogue setup

The technical repository is gamecol. Keep `main` and its production deployment unchanged until acceptance. Revision branch `feature/ludex-revision-1-1` uses Preview. Never share keys in chat or commit `.env` files.

## Service configuration

Vercel project → Settings → Environment Variables (Secret): `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET`, `STEAMGRIDDB_API_KEY`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED`. Marketplace injects the database values. All three catalogue secrets are already present in project metadata as of 2026-12-11. Do not replace them. IGDB uses server-side Twitch client credentials; SteamGridDB uses bearer auth. See https://api-docs.igdb.com/ and https://www.steamgriddb.com/api/v2. Attribution remains visible. User-selected artwork is a private URL preference, not a redistribution or license claim.

## Database isolation & migrations

Inspect Neon project branches and check the actual branch attached to a Preview deployment before running any test writes. The Marketplace resource is known but sharing one store does not prove separation. Use an isolated Neon test branch (no production data writes); never test on a shared production database. Current `scripts/probe-services.mjs` executes fixed read-only checks during this revision's Preview build only when LUDEX_LIVE_PROBE=1 and prints sanitized status only.

From a trusted terminal with a privately configured **test branch** `.env.local`, first back up the database and verify its branch. Then run `npm run db:migrate`. Migration 001 creates relational entities and transactional read/save functions, migration 002 adds revocable sessions. The legacy JSONB table is retained. No destructive migration, no automatic migration on request/build, no automatic personal-data copy. If old libraries contains nonempty rows, run the explicit validated import procedure before switching read paths (see PROGRESS.md). Production migration only after review and a verified backup.

## Account (single owner)

Keep the existing scrypt + signed JWT + database-revocable session model for one-owner usage. Managed Neon Auth offers managed user lifecycle, identity providers and future multi-user registration; configuration exists but actual signup policy, origins, user and session have not been verified. Switching would need owner allowlisting, identity mapping and account migration. Do not open public registration. Neon Realtime is not needed for the current scale; use serial auto-save and version conflict handling first.

On your own computer (Windows, Linux or macOS, Node 24) in this repository run `npm run auth:hash`. The terminal uses masked raw input and confirms the password. The script writes `OWNER_PASSWORD_HASH` and `SESSION_SECRET` to `.env.owner.local` (ignored by git, refuses overwrite). Copy each value privately into Vercel Secret variables. Generate separate values for the isolated Preview account and eventual Production account. Keep the original password in your password manager. Do not send secrets in chat. Remove the local secret file after securing credentials. Redeploy Preview. Authenticated routes require a valid signed, unexpired token, a matching environment and an unrevoked database session. Logout revokes the server session. No default password.

Once logged in: use the live IGDB search, add a non-demo game, wait for saved state, reload and open another authenticated browser. Test concurrent edits; stale drafts must remain available and cannot overwrite newer cloud state. The system health panel in Settings → Account executes real authenticated checks. Export backup before switching accounts; import only explicitly. The demo catalogue is separate and clearly selected. For the artwork picker, confirm candidate game/edition before selecting images; manual selection is stored apart from external metadata.

## Environment / rollback

Preview access requires existing Vercel authentication. Do not weaken deployment protection. Main remains at the preserved release commit. Review build logs and `docs/PROGRESS.md`; no production promotion before explicit approval. For rollback, use the previous deployed code and retain old database schema/backups. A legacy reader cannot automatically read new relational-only changes; export the new collection first.

### Legacy import (only on verified isolated database, or reviewed production cutover)

After migration 003, set `LUDEX_BACKUP_DIR` to an existing private directory outside this checkout and run `node --env-file=.env.local --import tsx scripts/import-legacy.ts`. It writes a private JSON backup with checksum before the atomic version-locked import, never modifies the legacy table, refuses an already populated target, and verifies entry/award/score/review/ranking signatures. If verification reports a mismatch, stop and retain both schemas and the backup. `npm run db:migrate` now uses one locked direct Postgres transaction and checks recorded checksums; no migration runs automatically from requests.

### Isolated Preview database

Preview app code accepts `LUDEX_PREVIEW_DATABASE_URL` only when its hostname matches `LUDEX_PREVIEW_DB_HOST`. Apply both to the revision Git branch in Vercel Preview once connection transfer is approved. Use the pooled isolated endpoint as the Sensitive URL. Production reads `DATABASE_URL`. The Neon `ludex-preview` branch has 001–004 applied and verified. Preview owner login will also require separately generated `OWNER_PASSWORD_HASH` and `SESSION_SECRET`.

## Topluluk (migration 007)

`migrations/007_social.sql` yalnız ekleme yapar: `ludex.profiles`, `ludex.comments`, `ludex.follows` tabloları, `ludex.posts` için `kind`, `game`, `payload` sütunları ve `social_*` fonksiyonları. Mevcut gönderiler korunur, eski başlık gövdeye katılarak gösterilir. Önce Preview veritabanı dalında yedekle ve `npm run db:migrate` çalıştır; Production veritabanına yalnız açık onaydan ve doğrulanmış yedekten sonra uygula. Migration uygulanmadan Topluluk "şu an açılamıyor" der, kişisel profil ve incelemeler cihazda çalışmaya devam eder; arşiv kaydı etkilenmez (etkinlik kaydı en iyi çabadır, hatası yutulur).

## Gizli hesap ve bildirimler (migration 009)

`migrations/009_privacy_notifications.sql` yalnız ekleme yapar: `ludex.follows.status` sütunu (varsayılan `accepted`, mevcut takipler değişmez), `ludex.notifications` tablosu, beğeni/yorum/takip tetikleyicileri ve `social_*` fonksiyonlarının yeni sürümleri. 007 ve 008 dosyalarına dokunulmadı. Önce yedek dal (`*-before-009`), sonra `npm run db:migrate`; Production için açık onay gerekir. Doğrulama: `schema_migrations` içinde 009, `to_regclass('ludex.notifications')` dolu, `ludex.social_notifications('x')` çalışıyor, gönderi ve takip sayıları değişmemiş.
