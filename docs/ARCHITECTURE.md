# Architecture

## Runtime

Next.js 16 App Router + React 19 + TypeScript, deployed on Vercel. Plain CSS tokens and components keep the material system under direct control. Lucide provides icons. No GPU canvas or render-loop animation is required for the core UI.

Browser → same-origin Next route handlers → Neon Postgres / IGDB. Twitch OAuth client credentials stay on the server. No browser calls directly to Twitch or authenticated IGDB.

## Data and persistence

`Game` is provider metadata; IDs are explicitly namespaced `demo-*` or `igdb-*`. Steam asset IDs are never treated as IGDB IDs. `Entry` stores status, format, platform, hours, score, review, spoiler flag, favorites, physical checklist and timestamp. One game has one entry in v1. `ranking` and `awards` reference entry IDs. Removing a game removes these references.

For the personal v1, Neon stores a versioned library aggregate in JSONB (`libraries`, owner `owner`). This preserves atomic updates across entries, ranking and awards. Optimistic concurrency compares the last-read version before updating. The payload is capped at 3 MB and 5,000 entries. Larger or multi-user deployments should normalize entries, ownership copies, play sessions, awards and lists; schema migration is intentionally separate from the UI.

A browser-local collection and cloud collection have distinct storage keys. Editing demo data creates a local collection. Local storage failures surface an error; JSON export remains available. Entering cloud mode loads cloud data and preserves local data separately. Cloud writes are explicit, showing a dirty indicator; a local draft remains recoverable. Re-loading cloud data requires confirmation. No silent last-write-wins merge is attempted.

## API

| Method | Route         | Behavior                                                                          |
| ------ | ------------- | --------------------------------------------------------------------------------- |
| GET    | /api/auth     | Configuration flags and session boolean only; never keys                          |
| POST   | /api/auth     | Same-origin password verification; sets HttpOnly signed cookie                    |
| DELETE | /api/auth     | Same-origin session expiry                                                        |
| GET    | /api/library  | Authenticated read, no-store                                                      |
| PUT    | /api/library  | Authenticated same-origin validated aggregate write; version conflict → 409       |
| GET    | /api/games?q= | Demo search without configured authenticated account; otherwise server IGDB query |

## Security

Single-owner private access, no public registration. Scrypt salt/hash, timing-safe comparison, HS256 session restricted by issuer/audience/subject, seven-day expiry, HttpOnly Secure SameSite=Lax production cookie. Cross-origin state changes rejected. Login attempts use a database-backed global 10-attempt / 15-minute bucket; this deliberately favors protection over availability for the private owner. IGDB API uses a global 3-request / one-second bucket plus provider error handling; upstream 429 still returns a visible retry error. Rate limits persist across Vercel instances. Token renewal is coalesced per instance and retried once on 401.

Zod validates imports and writes, scores, payload size, duplicate IDs and dangling ranking/award references. Image URLs are limited to known IGDB/Steam hosts. User reviews are rendered as text, never injected HTML. Data is not posted to a public profile. Environment values are excluded from Git and never prefixed NEXT*PUBLIC*.

## IGDB and assets

Uses fields for names, cover/artwork/screenshots, genres, platforms, summary, developer and optional YouTube video. Cache revalidation: 1 hour. Timeout: 10–12 seconds. Query syntax is generated server-side and search is allowlisted. UI debounce: 350 ms with AbortController. Seed catalog descriptions are original Turkish copy; live IGDB descriptions retain their source language.

No external reviews/scores are fabricated. Demo personal ratings/awards are examples. Demo art is locally optimized Steam promotional CDN art; IGDB artwork is used for live results. Missing images fall back to a named placeholder.

## Deliberate limits

No automated platform library import, remote game launching, automatic playtime capture, external review aggregator, multi-user social graph, offline service-worker cache or comprehensive keyboard/gamepad roving focus in v1. The install manifest enables a standalone entry where supported; it is not an offline guarantee. Live IGDB artwork and externally hosted fonts need network. Multi-copy ownership and playthrough history are roadmap items. Safari/iOS physical-device rendering requires a device pass.
