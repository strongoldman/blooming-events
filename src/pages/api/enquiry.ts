// POST /api/enquiry: the "Plan your event" form. Checks the details on the server, saves the enquiry,
// then alerts the team through n8n. Server route (runs on Vercel), so it opts out of prerendering.
import type { APIRoute } from 'astro';
import { createHash, randomBytes } from 'node:crypto';
import { and, count, eq, gt } from 'drizzle-orm';
import { getSecret } from 'astro:env/server';
import { waitUntil } from '@vercel/functions';
import { db, schema } from '../../lib/db';
import { sendAlert, retryUnsentAlerts } from '../../lib/n8n';
import type { Enquiry } from '../../lib/db/schema';
import { EnquiryInput } from '../../lib/enquiry-input';

export const prerender = false;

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
