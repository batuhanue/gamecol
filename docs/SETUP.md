# Vercel + Neon + IGDB setup

The app runs immediately with demo/local data. Cloud persistence and live IGDB search are activated only when the server configuration is complete.

## 1. Vercel project

Import `batuhanue/gamecol`, framework **Next.js**, root directory repository root, Node.js **24.x**. Build `npm run build`; install `npm ci`. Keep secrets only in Vercel Environment Variables. Use separate databases/credentials for previews where needed.

## 2. Database

In Vercel → Storage → Create Database → Neon, create a Postgres database (Frankfurt is appropriate for a Türkiye-centered personal app) and connect it to Gamecol. Neon is provisioned through the Vercel Marketplace; the discontinued standalone Vercel Postgres is not used. Select a free plan if available and appropriate; review billing before selecting a paid tier.

The integration should inject `DATABASE_URL`. Run the migration against the intended database from a trusted machine:

```sh
cp .env.example .env.local
# Fill values privately; never commit or paste them into chat.
npm run db:migrate
```

Alternatively execute the two CREATE TABLE statements in `scripts/migrate.mjs` in Neon's SQL editor. Do not run migrations automatically on every request or every preview deployment.

## 3. Personal account

Generate a hash and a random session secret locally:

```sh
npm run auth:hash
```

Use a unique password with at least 12 characters. The script reads the password from standard input and hides terminal echo. Put generated `OWNER_PASSWORD_HASH` and `SESSION_SECRET` into Vercel project environment variables. Keep the actual password in your password manager. No default password ships with the project.

Redeploy, then Appearance / Settings → Hesap → Giriş yap. Existing local collection stays separate. Export it before login; after login, import the backup and click **Buluta kaydet** to migrate it to the cloud. The first cloud account starts empty.

## 4. IGDB catalog

1. Sign in at https://dev.twitch.tv/console/apps with Twitch two-factor authentication enabled.
2. Register an application. Follow the current IGDB instructions for redirect URL and choose a confidential client.
3. Create a Client Secret.
4. Put Client ID into `IGDB_CLIENT_ID`, secret into `IGDB_CLIENT_SECRET` in Vercel environment variables. Never send the secret in chat and never use NEXT*PUBLIC* variables.
5. Redeploy. Sign in to Gamecol and open search. It should display **IGDB kataloğu** rather than **Örnek katalog**.

OAuth access tokens are generated and refreshed on the server. This flow does not require the user to log in with Twitch in Gamecol. IGDB access is for metadata; it does not import an Xbox or Steam account library.

## Verify

- Anonymous visitors see only example/browser-local data.
- /api/library rejects an unsigned request.
- Add a live IGDB game, save to cloud, open the account on another device and check the record.
- Change the same collection on two devices and confirm the older version gets a conflict, not a silent overwrite.
- Export a JSON backup, import it in a fresh browser and verify the entry count, awards and order.
- Rotate SESSION_SECRET to invalidate all existing sessions when needed.

## Troubleshooting

- **Local/demo mode**: database/account variables are missing, or you have not signed in.
- **Cloud read/write error**: verify the database connection and that migrations ran.
- **IGDB error**: verify Twitch app ID/secret and status; do not log the secret.
- **409 conflict**: export local changes, reload cloud after confirmation, then reapply changes. Automatic merging is not implemented.
- **429 login**: the account's attempt window lasts 15 minutes.

The current app is a single-owner private collection. A public multi-user product needs per-user identities, authorization, tenant isolation and account lifecycle work before opening registration.
