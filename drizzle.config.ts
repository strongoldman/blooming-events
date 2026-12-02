import { defineConfig } from 'drizzle-kit';

// Reads DATABASE_URL from .env (never commit .env). Commands: npx drizzle-kit generate / migrate
try { process.loadEnvFile('.env'); } catch { /* no .env yet */ }

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/lib/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
