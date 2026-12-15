# Gamecol

**Keşfet. Biriktir. İz bırak.**

A responsive, Turkish-first personal game collection web app. Cinematic game worlds, rounded glass surfaces, a real local collection, reviews, physical copy checklists, and **Podyum**: your own rankings and awards.

## Run

```sh
npm ci
npm run dev
```

Open http://localhost:3000. No credentials are required for the clearly labeled 12-game demo catalog. Editing creates a browser-local collection. Settings → Koleksiyon → Boş koleksiyonla başla starts an empty shelf.

## Included

- Discover: cinematic game switcher, horizontal shelves, curated categories, continue-playing cards.
- Collection: search, status/platform/ownership filters, grid/list, title/score/personal sorting, favorites.
- Game dossier: personal score from 0–10, hours, status, review, spoiler flag, ownership/platform and physical box/disc/manual/map checklist.
- Podyum: manual order using accessible buttons, independent numerical scores, custom named awards and award years.
- Journal: saved reviews with spoiler reveal.
- Appearance: dynamic game artwork, animated Aurora, Night; reduced motion/transparency; OS preference support.
- Persistence: local storage, validated JSON export/import, optional authenticated Neon cloud persistence with optimistic concurrency.
- Server-only IGDB OAuth and search with caching, timeouts and database-backed request limits.
- Install manifest, keyboard navigation, focus-trapping native dialogs and responsive phone/tablet/desktop layouts.
- Interface sounds drawn from the app's own materials: the glass dock rings like a struck glass bar with one pitch per section, content and sheets answer like a game case, switches latch, success seats like a disc and awards ring like the crystal cup. The dock's strike lands with the lens, and success only sounds for a save that is final: on this device at once, in the cloud after the server confirms it. Quiet by default, adjustable or off in Settings → Görünüm → Ses, stored only on this device.

## Production setup

See [docs/SETUP.md](docs/SETUP.md) for Vercel + Neon, account setup and IGDB credentials. A blank environment intentionally exposes **only the demo/local application**. It never exposes private cloud data or unrestricted IGDB credentials.

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Product & design

- [Research, design decisions and roadmap](docs/PRODUCT.md)
- [Architecture and API contract](docs/ARCHITECTURE.md)
- [Validation and known limits](docs/VALIDATION.md)

The glass material is an original web approximation inspired by Apple's design principles, not Apple's proprietary native renderer. Refraction support and performance vary by browser. Game assets belong to their rights holders; the demo uses locally optimized Steam promotional art and original short editorial descriptions. Live catalog metadata and images come from IGDB when configured. No community scores, user reviews or ownership claims are fabricated.
