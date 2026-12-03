# Blooming Events website

Event planning and styling brand in Ugbor, GRA, Benin City. The site shows her work (blooming flower + lookbook albums) and turns visitors into enquiries handled by a real person.

## Stack
Astro 7 + Tailwind 4 (Vercel adapter) · Neon Postgres + Drizzle · Better Auth (staff only) · n8n automations · Blender renders for the flower.

## Commands
- `npm run dev` — local site at http://localhost:4321
- `npm run build` — production build (must pass before any commit)
- `npm run serve-build` — serve the build like Vercel (headers, compression) at http://localhost:4500
- `npm test` — unit tests (Vitest) + browser tests (Playwright, phone and laptop, installed Chrome)
- `npm run check` — TypeScript and Astro type check (must show 0 errors)

## Rules
- Small changes, one at a time; explain the plan before big changes.
- No online payments. No client login. No fake reviews or testimonials. No prices.
- Secrets only in `.env` (git-ignored) and Vercel env vars; never in code.
- Design tokens live in `src/styles/global.css` (@theme); style guide in `docs/style-guide.md`.
- Never red text on charcoal (use petal #F2B8BF); garnet for accent text on light.
- Every animation respects `prefers-reduced-motion`.
- Pages are static by default; only server routes set `export const prerender = false`.
- Record design/architecture changes in `docs/adr/`.

## Folders
- `src/pages` routes · `src/components` UI parts · `src/layouts` page shell
- `src/content` collections data · `src/lib` server code (db, auth, n8n)
- `public/flower` Blender renders · `design/blender` .blend + render scripts
- `docs` spec, style guide, ADRs · `n8n` exported workflows
