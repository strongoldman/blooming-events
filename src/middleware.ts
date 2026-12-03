// Guards the private staff area. Every /staff and /admin page is checked here on the server,
// and each page checks again before reading or changing anything (a hidden button is never the only lock).
import { defineMiddleware } from 'astro:middleware';
import { getAuth } from './lib/auth';

/** Pages inside /staff that people reach before they are signed in. */
const OPEN = new Set(['/staff/login', '/staff/join', '/staff/forgot-password', '/staff/reset-password']);

const zoneOf = (p: string) =>
  p === '/admin' || p.startsWith('/admin/') ? 'admin' : p === '/staff' || p.startsWith('/staff/') ? 'staff' : null;

export const onRequest = defineMiddleware(async (ctx, next) => {
  const path = ctx.url.pathname.replace(/\/+$/, '') || '/';
  const zone = zoneOf(path);
  if (!zone) return next();                                   // public site: untouched (and still prerendered)

  const auth = getAuth();
  const found = auth ? await auth.api.getSession({ headers: ctx.request.headers }).catch(() => null) : null;
  ctx.locals.user = found?.user ?? null;
  ctx.locals.session = found?.session ?? null;

  let res: Response;
  if (OPEN.has(path)) res = await next();
  else if (!found) res = ctx.redirect('/staff/login?next=' + encodeURIComponent(ctx.url.pathname + ctx.url.search), 303);
  else if (zone === 'admin' && found.user.role !== 'admin') res = ctx.redirect('/staff?denied=1', 303);
  else res = await next();

  // private pages: never cached, never indexed, never framed, never leak their address to other sites
  try {
    res.headers.set('cache-control', 'no-store');
    res.headers.set('x-robots-tag', 'noindex, nofollow');
    // same-origin, not no-referrer: no-referrer also makes browsers send "Origin: null" on our own forms, and Astro's
    // cross-site check then refuses them (403) in browsers that don't send Sec-Fetch-Site (iOS before 16.4, some in-app browsers)
    res.headers.set('referrer-policy', 'same-origin');
    res.headers.set('x-frame-options', 'DENY');
  } catch { /* immutable redirect headers: nothing private in them */ }
  return res;
});
