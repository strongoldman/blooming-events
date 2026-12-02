// robots.txt: search engines may read every public page; the API is off limits.
// Points them at the sitemap using the site address from astro.config.mjs.
// (The staff area is not listed here so its address is not advertised; its pages say noindex and need a login.)
import type { APIRoute } from 'astro';

export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const lines = ['User-agent: *', 'Allow: /', 'Disallow: /api/'];
  if (site) lines.push('', `Sitemap: ${new URL('/sitemap.xml', site).href}`);
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
