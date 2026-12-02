// @ts-check
import { defineConfig, envField } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import vercel from '@astrojs/vercel';

// Pages are static by default; only server routes (export const prerender = false) run on Vercel.
export default defineConfig({
  site: 'https://bloomingevents.ng',
  adapter: vercel(),
  vite: { plugins: [tailwindcss()] },
  env: {
    // Read only on the server, never sent to the browser. Values live in .env (local) and Vercel env vars.
    schema: {
      DATABASE_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      N8N_WEBHOOK_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      N8N_SHARED_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      IP_SALT: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
});
