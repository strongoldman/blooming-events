// The Plan your event popup, end to end in the browser. The server answer is played back here (no database,
// nothing is saved or sent), so these tests check what visitors see: friendly errors, a sending state,
// the thank-you with the reference, and the WhatsApp fallback when sending fails.
import { test, expect, type Page } from '@playwright/test';

const open = async (page: Page) => {
  await page.goto('/privacy');
  await page.locator('[data-plan]').first().evaluate((el: HTMLElement) => el.click());
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  return dialog;
};

test('the form is only in the popup, not on the page', async ({ page }) => {
  for (const path of ['/', '/our-work', '/privacy']) {
    await page.goto(path);
    expect(await page.locator('form[data-enquiry-form]:not(dialog form)').count(), path).toBe(0);
    expect(await page.locator('dialog form[data-enquiry-form]').count(), path).toBe(1);
  }
});

test('an empty form gets a friendly message and focus goes to the name', async ({ page }) => {
  let called = false;
  await page.route('**/api/enquiry', (r) => { called = true; return r.abort(); });
  const dialog = await open(page);
  await dialog.getByRole('button', { name: 'Send my request' }).click();
  await expect(dialog.locator('[data-error]')).toHaveText('Add your name so we know who to reply to.');
  await expect(dialog.locator('input[name="name"]')).toBeFocused();
  expect(called).toBe(false);
});

test('"Other event" asks for a short description', async ({ page }) => {
  const dialog = await open(page);
  await expect(dialog.locator('input[name="other"]')).toBeHidden();
  await dialog.locator('select[name="type"]').selectOption('Other event');
  await expect(dialog.locator('input[name="other"]')).toBeVisible();
  await expect(dialog.locator('input[name="other"]')).toBeFocused();
});

const fill = async (dialog: ReturnType<Page['locator']>) => {
  await dialog.locator('input[name="name"]').fill('Ada Test');
  await dialog.locator('input[name="phone"]').fill('0803 000 0000');
  await dialog.locator('input[name="email"]').fill('ada@example.com');
};

test('a sent request shows the thank-you with its reference', async ({ page }) => {
  let sent: Record<string, unknown> | null = null;
  await page.route('**/api/enquiry', async (r) => {
    sent = r.request().postDataJSON();
    await r.fulfill({ json: { ok: true, ref: 'BE-TEST42', confirmationSent: true } });
  });
  const dialog = await open(page);
  await fill(dialog);
  await dialog.getByRole('button', { name: 'Send my request' }).click();
  await expect(dialog.locator('[data-sent]')).toBeVisible();
  await expect(dialog.locator('[data-sent]')).toContainText('Thank you, Ada');
  await expect(dialog.locator('[data-sent]')).toContainText('BE-TEST42');
  await expect(dialog.locator('[data-sent]')).toContainText('ada@example.com');
  await expect(dialog.locator('[data-sent]')).toBeFocused();
  expect(sent).toMatchObject({ name: 'Ada Test', phone: '0803 000 0000', email: 'ada@example.com', company: '' });
});

test('the server\'s own message is shown next to the right field', async ({ page }) => {
  await page.route('**/api/enquiry', (r) => r.fulfill({ status: 422, json: { ok: false, field: 'email', message: 'Check your email address, for example name@gmail.com.' } }));
  const dialog = await open(page);
  await fill(dialog);
  await dialog.getByRole('button', { name: 'Send my request' }).click();
  await expect(dialog.locator('[data-error]')).toHaveText('Check your email address, for example name@gmail.com.');
  await expect(dialog.locator('input[name="email"]')).toBeFocused();
});

test('if sending fails, the details are kept and WhatsApp is offered', async ({ page }) => {
  await page.route('**/api/enquiry', (r) => r.abort());
  const dialog = await open(page);
  await fill(dialog);
  await dialog.getByRole('button', { name: 'Send my request' }).click();
  await expect(dialog.locator('[data-error]')).toContainText('send it to us on WhatsApp');
  const wa = dialog.getByRole('link', { name: 'Send it on WhatsApp instead' });
  await expect(wa).toBeVisible();
  expect(await wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/234\d+\?text=.*Ada%20Test/);
  await expect(dialog.locator('input[name="name"]')).toHaveValue('Ada Test');
});
