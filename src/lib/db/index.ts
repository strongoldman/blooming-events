// Database connection (Neon Postgres over HTTP, which suits Vercel's short-lived functions).
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { getSecret } from 'astro:env/server';
import * as schema from './schema';

let cached: ReturnType<typeof drizzle<typeof schema>> | null = null;

/** The database, or null when DATABASE_URL is not set (so callers can answer kindly instead of crashing). */
export function db() {
  if (cached) return cached;
  const url = getSecret('DATABASE_URL');
  if (!url) return null;
  cached = drizzle(neon(url), { schema });
  return cached;
}
export { schema };
