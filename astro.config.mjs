// @ts-check
import { defineConfig, envField } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import vercel from '@astrojs/vercel';
import { loadEnv } from 'vite';

// The site's public address, used for canonical links, sitemap.xml and robots.txt.
// No domain has been bought yet, so it is never hard-coded here:
//   1. SITE_URL, if set (in .env or Vercel), e.g. once her own domain is bought;
//   2. otherwise, on Vercel, the project's production address (Vercel provides it at build time,
//      and it switches to her own domain automatically once one is added in Vercel);
//   3. otherwise this computer (local development).
const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');
const site = (env.SITE_URL
  || (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`)
  || 'http://localhost:4321').replace(/\/+$/, '');

// Pages are static by default; only server routes (export const prerender = false) run on Vercel.
export default defineConfig({
  site,
  adapter: vercel(),
  // Easy-to-remember way in for the team: /admin goes to the staff area (which asks them to sign in).
  redirects: { '/admin': '/staff' },
  vite: { plugins: [tailwindcss()] },
  markdown: { syntaxHighlight: false },   // no code blocks on the site; Shiki's inline styles would clash with the CSP below
  // Content Security Policy: Astro adds a fingerprint (hash) of every script and style it builds to each page,
  // so only the site's own code can run, even if someone slips text into a page. Inline style="" attributes
  // (positions of the rose labels and similar) are allowed; they cannot run code. Rules that only work as a
  // response header (frame-ancestors) are in vercel.json. Not applied by `npm run dev`; check with a build.
  security: {
    csp: {
      algorithm: 'SHA-256',
      directives: [
        "default-src 'self'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "media-src 'self'",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-src 'none'",
        'upgrade-insecure-requests',
      ],
      scriptDirective: { resources: ["'self'"] },
      styleDirective: { resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }] },
    },
  },
  env: {
    // Read only on the server, never sent to the browser. Values live in .env (local) and Vercel env vars.
    schema: {
      DATABASE_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      N8N_WEBHOOK_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      N8N_SHARED_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      N8N_RESET_WEBHOOK_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      N8N_SUMMARY_WEBHOOK_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      CRON_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      IP_SALT: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Staff sign-in (Better Auth). BETTER_AUTH_URL is the site's own address (the same as the public site address)
      BETTER_AUTH_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      BETTER_AUTH_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Her social pages, kept out of git. Read at build time; the footer shows only the ones set.
      INSTAGRAM_URL: envField.string({ context: 'server', access: 'public', optional: true }),
      TIKTOK_URL: envField.string({ context: 'server', access: 'public', optional: true }),
    },
  },
});
