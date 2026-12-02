// Staff sign-in (Better Auth, email + password). Only the team has accounts: sign-up is switched off,
// the first admin is made with `npm run create-admin`, and everyone else joins through an admin's invite link.
// Passwords are hashed by Better Auth; sessions and sign-in attempt counters live in Neon.
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { getSecret } from 'astro:env/server';
import { db, schema } from './db';

export const ROLES = ['admin', 'staff'] as const;
export type Role = (typeof ROLES)[number];
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
const DAY = 60 * 60 * 24;

function create() {
  const d = db();
  const secret = getSecret('BETTER_AUTH_SECRET');
  const baseURL = getSecret('BETTER_AUTH_URL');
  if (!d || !secret || !baseURL) return null;
  return betterAuth({
    appName: 'Blooming Events staff',
    secret,
    baseURL,
    basePath: '/api/auth',
    database: drizzleAdapter(d, {
      provider: 'pg',
      schema: { user: schema.users, session: schema.sessions, account: schema.accounts, verification: schema.verifications, rateLimit: schema.rateLimits },
    }),
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: PASSWORD_MIN, maxPasswordLength: PASSWORD_MAX, autoSignIn: false },
    user: { additionalFields: { role: { type: 'string', required: false, defaultValue: 'staff', input: false } } },
    session: { expiresIn: 7 * DAY, updateAge: DAY },          // signed out after 7 days without use
    rateLimit: {
      enabled: true,                                          // also on localhost, so it can be tested
      storage: 'database',
      window: 60,
      max: 60,
      customRules: { '/sign-in/email': { window: 15 * 60, max: 8 } },   // 8 sign-in tries per 15 minutes per address
    },
    // Only what the staff area uses is reachable over the web; everything else is switched off.
    disabledPaths: [
      '/sign-up/email', '/update-user', '/change-email', '/delete-user', '/request-password-reset', '/reset-password',
      '/forget-password', '/send-verification-email', '/verify-email', '/sign-in/social', '/link-social', '/unlink-account',
      '/list-accounts', '/refresh-token', '/get-access-token', '/account-info',
    ],
    telemetry: { enabled: false },
  });
}

let cached: ReturnType<typeof create> = null;
/** Better Auth, or null when the database or auth settings are missing (pages then say so kindly). */
export function getAuth() {
  if (!cached) cached = create();
  return cached;
}

export type Auth = NonNullable<ReturnType<typeof create>>;
export type Session = Auth['$Infer']['Session'];

/** Only a path on this site ("/staff/..."), never a full or protocol-relative URL, so sign-in can't bounce people elsewhere. */
export function safeNext(next: string | null | undefined, fallback = '/staff') {
  if (!next || !/^\/(?![/\\])/.test(next) || /[\r\n\t]/.test(next)) return fallback;
  return next;
}
