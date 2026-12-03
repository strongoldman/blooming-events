# Blooming Events

Website for Blooming Events, an event planning and styling brand in Ugbor, GRA, Benin City.
It shows her work (an opening rose and three film albums) and turns visitors into enquiries that a real person follows up.

**Live:** https://blooming-events-kappa.vercel.app

## How it works

1. A visitor fills in **Plan your event**. The server checks the details and saves the enquiry in Postgres with a reference like `BE-7K3Q9P`.
2. The site calls an **n8n** workflow (protected by a shared secret), which emails the team every detail and sends the client a copy.
3. Staff sign in to a private **staff area** to move each enquiry through its stages and add notes. The admin invites staff by email.
4. Every morning a **Vercel Cron** job asks n8n to email the team a summary: new, waiting, gone-quiet and upcoming enquiries.

If n8n is down, the enquiry is still saved and the alert is retried later, so no lead is lost.

What it never does: online payments, client logins, prices, or made-up reviews.

## Stack

Astro 7 + Tailwind 4 on Vercel · Neon Postgres + Drizzle · Better Auth (staff only) · n8n · Blender renders for the rose.
Public pages are static; only the enquiry API, the staff area and the cron route run on the server.

## Run it

```sh
npm install
cp .env.example .env    # fill in your own values; never commit .env
npm run dev             # http://localhost:4321
```

| Command | What it does |
|---|---|
| `npm run build` | Production build |
| `npm run check` | TypeScript and Astro type check |
| `npm test` | Unit tests (Vitest), then browser tests on phone and laptop sizes (Playwright, installed Chrome) |
| `npm run serve-build` | Serve the build the way Vercel does, at http://localhost:4500 |
| `npm run create-admin` | Create the first admin account |

## Folders

| Folder | What is in it |
|---|---|
| `src/pages` | Routes: public pages, `api/`, `staff/`, `admin/` |
| `src/components`, `src/layouts` | UI parts and page shells |
| `src/lib` | Server code: database, auth, n8n calls |
| `src/scripts` | Browser scripts: rose, albums, particles |
| `n8n/` | Backup copies of the four workflows (private parts replaced with placeholders) |
| `drizzle/` | Database migrations |
| `design/blender` | Blender files and render scripts for the rose and book |
| `docs/` | Spec, style guide and decision records (`docs/adr/`) |

## Secrets

All keys and webhook addresses live only in `.env` (git-ignored) and Vercel environment variables. `.env.example` lists the names.
