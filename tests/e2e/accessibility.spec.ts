// Accessibility: an automatic WCAG 2.2 AA check (axe) of every page and of the popup, plus the things
// a keyboard or screen-reader user relies on: skip link, menu, popup focus and Escape.
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { PAGES } from './pages';

const scan = (page: Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
const summary = (violations: Awaited<ReturnType<typeof scan>>['violations']) =>
  violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')})`);

for (const p of PAGES) {
  test(`${p.name} passes the WCAG 2.2 AA check`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });   // check the settled page, not mid-animation
    await page.goto(p.path);
    await page.evaluate(async () => {                        // bring every "reveal on scroll" section in
      for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); }
      scrollTo(0, 0);
    });
    const { violations } = await scan(page);
    expect(summary(violations)).toEqual([]);
  });
}

test('the Plan your event popup passes the WCAG 2.2 AA check', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/privacy');
  await page.locator('[data-plan]').first().evaluate((el: HTMLElement) => el.click());
  await expect(page.locator('dialog[open]')).toBeVisible();
  const { violations } = await scan(page);
  expect(summary(violations)).toEqual([]);
});

test('keyboard: the first Tab reaches "Skip to content"', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
});

test('keyboard: the popup takes focus, Escape closes it and focus returns', async ({ page }, info) => {
  await page.goto('/privacy');
  const opener = info.project.name === 'phone'
    ? page.locator('footer [data-plan], main [data-plan]').first()
    : page.locator('header [data-plan]').first();
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('phone menu: opens, Escape closes it and focus returns to the button', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the menu button only shows on phones and tablets');
  await page.goto('/');
  const btn = page.locator('#menu-btn');
  await btn.click();
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#mobile-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#mobile-menu')).toBeHidden();
  await expect(btn).toBeFocused();
});

test('phone menu: Tab stays inside the open menu', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the menu button only shows on phones and tablets');
  await page.goto('/');
  await page.locator('#menu-btn').click();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => !!document.activeElement?.closest('#site-nav'));
    expect(inside, `focus left the menu after ${i + 1} Tab presses`).toBe(true);
  }
});

test('tap targets are at least 24px (WCAG 2.2) and main buttons 44px', async ({ page }) => {
  for (const p of PAGES.filter((x) => !x.status)) {
    await page.goto(p.path);
    const small = await page.$$eval('a[href], button', (els) => els
      .filter((el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !el.closest('p, li p, [hidden], dialog:not([open])') && !el.classList.contains('sr-only'); })
      .filter((el) => { const r = el.getBoundingClientRect(); return r.height < 24 || r.width < 24; })
      .map((el) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"`));
    expect(small, `${p.path}: controls smaller than 24px`).toEqual([]);
    const btns = await page.$$eval('.btn-primary, .btn-ghost', (els) => els
      .filter((el) => el.getBoundingClientRect().height > 0)
      .filter((el) => el.getBoundingClientRect().height < 44).map((el) => el.textContent?.trim()));
    expect(btns, `${p.path}: buttons shorter than 44px`).toEqual([]);
  }
});
