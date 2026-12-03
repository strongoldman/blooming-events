// Her Instagram and TikTok pages. The addresses are private for now, so they live only in .env
// (git-ignored) and Vercel env vars, never in the code: INSTAGRAM_URL and TIKTOK_URL.
// Only well-formed https links on the real sites are used; anything else is ignored.
import { INSTAGRAM_URL, TIKTOK_URL } from 'astro:env/server';

export interface Social { name: 'Instagram' | 'TikTok'; handle: string; href: string }

function parse(name: Social['name'], raw: string | undefined, host: string, pattern: RegExp): Social | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:' || u.hostname.replace(/^www\./, '') !== host) return null;
    const m = u.pathname.match(pattern);
    if (!m) return null;
    return { name, handle: '@' + m[1], href: `https://www.${host}${u.pathname}` };
  } catch {
    return null;
  }
}

export const socials: Social[] = [
  parse('Instagram', INSTAGRAM_URL, 'instagram.com', /^\/([A-Za-z0-9._]{1,30})\/?$/),
  parse('TikTok', TIKTOK_URL, 'tiktok.com', /^\/@([A-Za-z0-9._]{1,24})\/?$/),
].filter((s): s is Social => s !== null);
