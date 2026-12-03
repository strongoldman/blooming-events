// sitemap.xml: the list of public pages Google and other search engines should read.
// Built from the same data as the pages, so a new album appears here automatically.
// The staff area (/staff, /admin) and the API are private and never listed.
// The site address comes from `site` in astro.config.mjs.
import type { APIRoute } from 'astro';
import { collections } from '../data/home';

export const prerender = true;

const pages = [
  { path: '/', priority: '1.0' },
  { path: '/our-work', priority: '0.8' },
  ...collections.map((c) => ({ path: `/our-work/${c.slug}`, priority: '0.7' })),
  { path: '/about', priority: '0.6' },
  { path: '/privacy', priority: '0.2' },
];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = ({ site }) => {
  if (!site) return new Response('Set `site` in astro.config.mjs', { status: 500 });
  const urls = pages
    .map((p) => `  <url>\n    <loc>${esc(new URL(p.path, site).href)}</loc>\n    <priority>${p.priority}</priority>\n  </url>`)
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
