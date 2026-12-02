// Better Auth's web endpoints (sign in, sign out, session). Server route.
import type { APIRoute } from 'astro';
import { getAuth } from '../../../lib/auth';

export const prerender = false;

export const ALL: APIRoute = (ctx) => {
  const auth = getAuth();
  if (!auth) return new Response(JSON.stringify({ message: 'Staff sign-in is not set up yet.' }), { status: 503, headers: { 'content-type': 'application/json' } });
  return auth.handler(ctx.request);
};
