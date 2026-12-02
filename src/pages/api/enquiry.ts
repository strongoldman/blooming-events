// POST /api/enquiry: the "Plan your event" form. Checks the details on the server, saves the enquiry,
// then alerts the team through n8n. Server route (runs on Vercel), so it opts out of prerendering.
import type { APIRoute } from 'astro';
import { createHash, randomBytes } from 'node:crypto';
import { and, count, eq, gt } from 'drizzle-orm';
import { z } from 'zod';
import { getSecret } from 'astro:env/server';
import { db, schema } from '../../lib/db';
import { sendAlert, retryUnsentAlerts } from '../../lib/n8n';

export const prerender = false;

const EVENT_TYPES = ['Wedding', 'Birthday', 'Tribute or memorial', 'Other event'] as const;
const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));

const Enquiry = z.object({
  name: z.string().trim().min(1, 'Add your name so we know who to reply to.').max(120),
  phone: z.string().trim().max(40).refine((v) => v.replace(/\D/g, '').length >= 10, 'Add a phone or WhatsApp number we can reach you on.'),
  email: z.string().trim().min(1, 'Add your email so we can send you a copy of your request.').max(160)
    .email('Check your email address, for example name@gmail.com.'),
  type: z.enum(EVENT_TYPES),
  other: opt(160),
  date: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional().transform((v) => (v ? v : null)),
  location: opt(160),
  guests: opt(40),
  ideas: opt(2000),
  page: opt(200),
  company: z.string().optional(),                 // honeypot: people never see or fill this field
}).refine((v) => v.type !== 'Other event' || !!v.other, { path: ['other'], message: 'Tell us a little about your event, for example "anniversary dinner".' });

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** A short reference like BE-7K3Q9P (no easily confused letters). */
const newRef = () => 'BE-' + [...randomBytes(6)].map((b) => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 32]).join('');

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const d = db();
  if (!d) return json({ ok: false, message: 'Our form is not connected yet. Please message us on WhatsApp or call us.' }, 503);

  let raw: unknown;
  try { raw = await request.json(); } catch { return json({ ok: false, message: 'Something went wrong. Please try again.' }, 400); }
  const parsed = Enquiry.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return json({ ok: false, field: String(issue?.path[0] ?? ''), message: issue?.message ?? 'Please check the form.' }, 422);
  }
  const v = parsed.data;
  if (v.company) return json({ ok: true, ref: newRef() });        // a bot filled the hidden field: pretend it worked, save nothing

  // spam limit: at most 5 enquiries per visitor every 10 minutes (IP stored only as a salted hash)
  const ipHash = createHash('sha256').update(`${getSecret('IP_SALT') ?? ''}:${clientAddress ?? 'unknown'}`).digest('hex').slice(0, 32);
  const [{ n }] = await d.select({ n: count() }).from(schema.enquiries)
    .where(and(eq(schema.enquiries.ipHash, ipHash), gt(schema.enquiries.createdAt, new Date(Date.now() - 10 * 60_000))));
  if (n >= 5) return json({ ok: false, message: 'We have your requests. Please give us a little time to reply, or call us.' }, 429);

  const [saved] = await d.insert(schema.enquiries).values({
    ref: newRef(), name: v.name, phone: v.phone, email: v.email, eventType: v.type, eventOther: v.type === 'Other event' ? v.other : null,
    eventDate: v.date, location: v.location, guests: v.guests, ideas: v.ideas, sourcePage: v.page, ipHash,
  }).returning();

  // alert the team now; if that fails the enquiry is still saved and the alert is retried later
  const alert = await sendAlert(saved);
  if (alert.ok) await retryUnsentAlerts(3).catch(() => 0);         // n8n is up: also send any older alerts that did not go through

  // confirmationSent: the visitor's copy really went out, so the thank-you can say so
  return json({ ok: true, ref: saved.ref, confirmationSent: alert.confirmationSent });
};
