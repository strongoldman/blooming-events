// Serves the finished build (.vercel/output/static) the way Vercel does, for speed checks and tests:
// compressed text files, clean addresses (/privacy -> privacy/index.html), the 404 page with status 404,
// long caching for /_astro files, the response headers listed in vercel.json, and the site's redirects
// (such as /admin -> /staff) from the build's own Vercel config.
// Static pages only: server routes (/api, /staff) need Vercel or `npm run dev`.
// Usage: npm run build, then: node scripts/serve-build.mjs [port]   (default 4500)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync, brotliCompressSync } from 'node:zlib';

const root = resolve('.vercel/output/static');
const port = Number(process.argv[2] ?? process.env.PORT ?? 4500);
const vercel = JSON.parse(await readFile('vercel.json', 'utf8'));
// vercel.json "source" patterns used here are plain regular expressions such as "/(.*)".
const headerRules = (vercel.headers ?? []).map((r) => ({ re: new RegExp(`^${r.source}$`), headers: r.headers }));
const built = JSON.parse(await readFile('.vercel/output/config.json', 'utf8'));
const redirects = (built.routes ?? []).filter((r) => r.status >= 300 && r.status < 400 && r.headers?.Location)
  .map((r) => ({ re: new RegExp(r.src), status: r.status, to: r.headers.Location }));

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.webm': 'video/webm', '.ico': 'image/x-icon',
};
const packed = new Map();                // compressed copies, made once per file
const compressible = new Set(['.html', '.css', '.js', '.json', '.xml', '.txt', '.svg']);

async function findFile(pathname) {
  const safe = normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, '');
  const base = join(root, safe);
  if (!base.startsWith(root)) return null;
  for (const candidate of [base, join(base, 'index.html'), `${base}.html`]) {
    try { if ((await stat(candidate)).isFile()) return candidate; } catch {}
  }
  return null;
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost');
  const move = redirects.find((r) => r.re.test(pathname));
  if (move) { res.writeHead(move.status, { location: move.to }); res.end(); return; }
  let file = await findFile(pathname);
  let status = 200;
  if (!file) { file = join(root, '404.html'); status = 404; }
  const ext = extname(file);
  let body = await readFile(file);
  const headers = { 'content-type': types[ext] ?? 'application/octet-stream' };
  for (const rule of headerRules) if (rule.re.test(pathname)) for (const h of rule.headers) headers[h.key.toLowerCase()] = h.value;
  if (pathname.startsWith('/_astro/')) headers['cache-control'] = 'public, max-age=31536000, immutable';
  const accept = String(req.headers['accept-encoding'] ?? '');
  if (compressible.has(ext)) {
    headers.vary = 'Accept-Encoding';
    const enc = accept.includes('br') ? 'br' : accept.includes('gzip') ? 'gzip' : null;
    if (enc) {
      const key = `${enc}:${file}`;
      if (!packed.has(key)) packed.set(key, enc === 'br' ? brotliCompressSync(body) : gzipSync(body));
      body = packed.get(key); headers['content-encoding'] = enc;
    }
  }
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}).listen(port, '127.0.0.1', () => console.log(`Serving the build at http://localhost:${port}`));
