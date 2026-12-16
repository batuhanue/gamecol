<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Ludex UI

Before UI edits read docs/design/CONSTITUTION.md, FOUNDATION.md, ENGINE.md and DECISIONS.md. Use the Design Engine roles (spacing, control geometry, logo slots, CoverArt) instead of new one-off values. Check the relevant HIG and pinned references linked there. Inspect the existing component and its responsive states. Justify new tokens. Change the owner of a rule instead of stacking overrides. Preserve storage, authentication, archive data and existing actions. Follow docs/design/QUALITY-GATES.md. Supply comparable before/after evidence, test results and a Preview link in the handoff. Never promote without explicit approval.

## Keşfet (Discovery Engine)

Before changing Keşfet, shelves, catalogue browsing or recommendations read docs/discovery/ARCHITECTURE.md, SHELVES.md, CATALOG.md, CONTENT-QUALITY.md, RECOMMENDATIONS.md and VALIDATION.md. Add a shelf through the registry (src/lib/discover/shelves.ts), never as hard-coded JSX. Never send review text or unnecessary personal data to IGDB or any AI service.
