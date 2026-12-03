// Every public page opens, has one main heading, and shows no errors in the browser.
import { test, expect } from '@playwright/test';
import { PAGES } from './pages';

for (const p of PAGES) {
  test(`${p.name} opens cleanly`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(`script error: ${e.message}`));
    page.on('console', (m) => {
      // the page-not-found test asks for a missing address on purpose; the browser logs that 404
      if (m.type() === 'error' && !(p.status === 404 && m.text().includes('404'))) problems.push(m.text());
    });
    const res = await page.goto(p.path);
    expect(res?.status()).toBe(p.status ?? 200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page).toHaveTitle(/Blooming Events/);
    await page.waitForTimeout(1500);                       // let the rose and album scripts start
    expect(problems).toEqual([]);
  });
}

test('pages do not scroll sideways', async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p.path);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `${p.path} is wider than the screen`).toBeLessThanOrEqual(0);
  }
});

test('every link on the site leads somewhere real', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const p of PAGES.filter((x) => !x.status)) {
    await page.goto(p.path);
    const hrefs = await page.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href')!.split('#')[0]).filter(Boolean));
    hrefs.forEach((h) => seen.add(h));
  }
  for (const href of seen) {
    if (href.startsWith('/staff') || href.startsWith('/admin')) continue;   // staff/admin pages run on the server (Vercel or npm run dev), not in this static build
    const res = await request.get(href);
    expect(res.status(), `${href} is broken`).toBe(200);
  }
});

test('people who prefer less motion see the open rose, still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-rose-box]')).not.toHaveClass(/playing/);
  await expect(page.locator('[data-still] img')).toBeVisible();
  const src = await page.locator('[data-still] img').evaluate((img: HTMLImageElement) => img.currentSrc);
  expect(src).toMatch(/bloom_060\.webp$/);
});

test('people who prefer less motion see album films still until they tap to watch', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/our-work/weddings');
  const paused = () => page.locator('[data-video]').evaluate((v: HTMLVideoElement) => v.paused);
  await page.waitForTimeout(2000);
  expect(await paused()).toBe(true);
  await page.locator('[data-stage]').click();
  await expect.poll(paused).toBe(false);
  await page.keyboard.press('Escape');
  await expect.poll(paused).toBe(true);
});

test('the rose blooms for everyone else', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-rose-box]')).toHaveClass(/playing/, { timeout: 10_000 });
});
