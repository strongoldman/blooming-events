// POST /api/enquiry: the "Plan your event" form. Checks the details on the server, saves the enquiry,
// then alerts the team through n8n. Server route (runs on Vercel), so it opts out of prerendering.
import type { APIRoute } from 'astro';
import { createHash, randomBytes } from 'node:crypto';
import { and, count, eq, gt } from 'drizzle-orm';
import { z } from 'zod';
import { getSecret } from 'astro:env/server';
import { waitUntil } from '@vercel/functions';
import { db, schema } from '../../lib/db';
import { sendAlert, retryUnsentAlerts } from '../../lib/n8n';
import type { Enquiry } from '../../lib/db/schema';
import { CALL_TIMES } from '../../data/enquiry';

export const prerender = false;

const EVENT_TYPES = ['Wedding', 'Birthday', 'Tribute or memorial', 'Other event'] as const;
/** Optional text: empty becomes null; every message is one a visitor can act on. */
const opt = (max: number, what: string) => z.string({ error: `Check the ${what}.` }).trim()
  .max(max, `Please keep the ${what} under ${max} characters.`).optional().transform((v) => (v ? v : null));
const required = (message: string, max: number, what: string) => z.string({ error: message }).trim()
  .min(1, message).max(max, `Please keep the ${what} under ${max} characters.`);

/** YYYY-MM-DD for "today" in Nigeria, plus or minus whole years. */
const lagosDay = (addYears = 0) => {
  const d = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date()) + 'T00:00:00Z');
  d.setUTCFullYear(d.getUTCFullYear() + addYears);
  return d.toISOString().slice(0, 10);
};
/** A real calendar day (rejects 2027-02-31) from today up to 5 years ahead. */
const eventDate = z.string({ error: 'Choose the date from the calendar.' }).optional().transform((v, ctx) => {
  if (!v) return null;
  const real = /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
  if (!real) { ctx.addIssue({ code: 'custom', message: 'Choose the date from the calendar.' }); return z.NEVER; }
  if (v < lagosDay()) { ctx.addIssue({ code: 'custom', message: 'That date has passed. Choose a date from today on, or leave it empty.' }); return z.NEVER; }
  if (v > lagosDay(5)) { ctx.addIssue({ code: 'custom', message: 'Choose a date within the next five years, or leave it empty.' }); return z.NEVER; }
  return v;
});

const EnquiryInput = z.object({
  name: required('Add your name so we know who to reply to.', 120, 'name'),
  phone: z.string({ error: 'Add a phone or WhatsApp number we can reach you on.' }).trim().max(40, 'Check your phone number.')
    .refine((v) => v.replace(/\D/g, '').length >= 10, 'Add a phone or WhatsApp number we can reach you on.'),
  email: required('Add your email so we can send you a copy of your request.', 160, 'email address')
    .pipe(z.email('Check your email address, for example name@gmail.com.')),
  type: z.enum(EVENT_TYPES, { error: 'Choose the type of event.' }),
  other: opt(160, 'event description'),
  date: eventDate,
  location: opt(160, 'location'),
  guests: opt(40, 'number of guests'),
  callTime: z.union([z.enum(CALL_TIMES), z.literal('')], { error: 'Choose a time from the list.' }).optional()
    .transform((v) => (v ? v : null)),                // empty = any time in the day
  page: z.string().optional().transform((v) => (v ? v.slice(0, 200) : null)),   // where the form was sent from; never blocks an enquiry
  company: z.unknown().optional(),                // honeypot: people never see or fill this field
}).refine((v) => v.type !== 'Other event' || !!v.other, { path: ['other'], message: 'Tell us a little about your event, for example "anniversary dinner".' });

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** A short reference like BE-7K3Q9P (no easily confused letters). */
const newRef = () => 'BE-' + [...randomBytes(6)].map((b) => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 32]).join('');

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const d = db();
  if (!d) return json({ ok: false, message: 'Our form is not connected yet. Please message us on WhatsApp or call us.' }, 503);

  let raw: unknown;
  try { raw = await request.json(); } catch { return json({ ok: false, message: 'Something went wrong. Please try again.' }, 400); }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return json({ ok: false, message: 'Something went wrong. Please try again.' }, 400);
  const parsed = EnquiryInput.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return json({ ok: false, field: String(issue?.path[0] ?? ''), message: issue?.message ?? 'Please check the form.' }, 422);
  }
  const v = parsed.data;
  if (v.company) return json({ ok: true, ref: newRef() });        // a bot filled the hidden field: pretend it worked, save nothing

  // spam limit: at most 5 enquiries per visitor every 10 minutes (IP stored only as a salted hash)
  const ipHash = createHash('sha256').update(`${getSecret('IP_SALT') ?? ''}:${clientAddress ?? 'unknown'}`).digest('hex').slice(0, 32);
  let saved: Enquiry;
  try {
    const [{ n }] = await d.select({ n: count() }).from(schema.enquiries)
      .where(and(eq(schema.enquiries.ipHash, ipHash), gt(schema.enquiries.createdAt, new Date(Date.now() - 10 * 60_000))));
    if (n >= 5) return json({ ok: false, message: 'We have your requests. Please give us a little time to reply, or call us.' }, 429);

    [saved] = await d.insert(schema.enquiries).values({
      ref: newRef(), name: v.name, phone: v.phone, email: v.email, eventType: v.type, eventOther: v.type === 'Other event' ? v.other : null,
      eventDate: v.date, location: v.location, guests: v.guests, callTime: v.callTime, sourcePage: v.page, ipHash,
    }).returning();
  } catch (err) {
    console.error('[enquiry] could not save:', err instanceof Error ? err.message : err);
    return json({ ok: false, message: 'We could not save your request just now. Please try again, or send it to us on WhatsApp.' }, 503);
  }

  // alert the team now; if that fails the enquiry is still saved and the alert is retried later
  let alert = { ok: false, confirmationSent: false };
  try {
    alert = await sendAlert(saved);
  } catch (err) {
    console.error(`[enquiry] alert step failed for ${saved.ref}:`, err instanceof Error ? err.message : err);
  }
  // n8n is up: send any older alerts that did not go through, after the visitor already has their answer
  if (alert.ok) waitUntil(retryUnsentAlerts(3).catch((err) => console.error('[enquiry] retry failed:', err instanceof Error ? err.message : err)));

  // confirmationSent: the visitor's copy really went out, so the thank-you can say so
  return json({ ok: true, ref: saved.ref, confirmationSent: alert.confirmationSent });
};
