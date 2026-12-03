// Security settings on every response, the content rules inside each page, and the files search engines read.
import { test, expect } from '@playwright/test';
import { PAGES } from './pages';

test('every page is sent with the security headers', async ({ request }) => {
  for (const p of PAGES) {
    const h = (await request.get(p.path)).headers();
    expect(h['strict-transport-security'], p.path).toContain('max-age=');
    expect(h['x-content-type-options'], p.path).toBe('nosniff');
    expect(h['x-frame-options'], p.path).toBe('DENY');
    expect(h['content-security-policy'], p.path).toContain("frame-ancestors 'none'");
    expect(h['referrer-policy'], p.path).toBe('strict-origin-when-cross-origin');
    expect(h['permissions-policy'], p.path).toContain('camera=()');
  }
});

test('every page carries a strict content rule (only the site\'s own scripts run)', async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p.path);
    const csp = await page.locator('meta[http-equiv="content-security-policy"]').getAttribute('content');
    expect(csp, p.path).toBeTruthy();
    const script = csp!.split(';').find((d) => d.trim().startsWith('script-src '))!;
    expect(script, p.path).not.toContain("'unsafe-inline'");
    expect(script, p.path).not.toContain("'unsafe-eval'");
    expect(csp, p.path).toContain("object-src 'none'");
  }
});

test('a script slipped into a page is blocked', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    (window as unknown as { injected: boolean }).injected = false;
    const blocked = new Promise<string>((r) => document.addEventListener('securitypolicyviolation', (e) => r(e.violatedDirective), { once: true }));
    const s = document.createElement('script'); s.textContent = 'window.injected = true'; document.body.append(s);
    return { ran: (window as unknown as { injected: boolean }).injected, directive: await blocked };
  });
  expect(result.ran).toBe(false);
  expect(result.directive).toMatch(/^script-src/);
});

test('links that open a new tab cannot reach back into the site', async ({ page }) => {
  for (const p of PAGES.filter((x) => !x.status)) {
    await page.goto(p.path);
    const unsafe = await page.$$eval('a[target="_blank"]', (as) => as.filter((a) => !/noopener|noreferrer/.test(a.getAttribute('rel') || '')).map((a) => a.outerHTML.slice(0, 80)));
    expect(unsafe, p.path).toEqual([]);
  }
});

test('sitemap.xml lists every public page, and robots.txt points to it', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  for (const p of PAGES.filter((x) => !x.status)) expect(xml, p.path).toContain(`${p.path === '/' ? '' : p.path}</loc>`);
  expect(xml).not.toContain('/staff');
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
  expect(robots).toContain('Disallow: /api/');
});

test('each page has its description, link-preview picture and the right indexing', async ({ page, request }) => {
  for (const p of PAGES) {
    await page.goto(p.path);
    expect(await page.locator('meta[name="description"]').getAttribute('content'), p.path).toBeTruthy();
    const img = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect((await request.get(new URL(img!).pathname)).status(), `${p.path} preview picture`).toBe(200);
    if (p.status === 404) await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    else await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  }
});

test('the team can get in: /admin goes to the staff area, and the footer has a Staff link', async ({ page, request }) => {
  const res = await request.get('/admin', { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers()['location']).toBe('/staff');           // /staff then asks them to sign in (server page)
  await page.goto('/');
  await expect(page.locator('footer a', { hasText: 'Staff' })).toHaveAttribute('href', '/staff/login');
});
