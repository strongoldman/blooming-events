// Tells n8n about a new enquiry so it can alert the team. The enquiry is always saved first;
// if n8n is slow or down, the alert is retried later (see retryUnsentAlerts), so no lead is lost.
import { and, asc, eq, isNull, lt, sql } from 'drizzle-orm';
import { getSecret } from 'astro:env/server';
import { db, schema } from './db';
import type { Enquiry } from './db/schema';

const MAX_ATTEMPTS = 8;

/** The details the alert needs (no internal fields such as the IP hash).
 *  teamEmails: everyone on the team right now (people the admin invited who set a password, plus the admin),
 *  read fresh each time so someone who is removed stops receiving alerts at once. */
function payload(e: Enquiry, teamEmails: string[]) {
  const site = getSecret('BETTER_AUTH_URL');
  return {
    ref: e.ref, name: e.name, phone: e.phone, email: e.email, eventType: e.eventType, eventOther: e.eventOther,
    eventDate: e.eventDate, location: e.location, guests: e.guests, callTime: e.callTime, sourcePage: e.sourcePage,
    createdAt: e.createdAt,
    teamEmails,
    staffUrl: site ? `${site.replace(/\/+$/, '')}/staff/enquiries/${e.ref}` : null,
  };
}

/** Team members' sign-in emails (at most 25, as a safety cap). An empty list still alerts the business Gmail. */
export async function teamEmails() {
  const d = db(); if (!d) return [];
  try {
    const rows = await d.select({ email: schema.users.email }).from(schema.users).limit(25);
    return [...new Set(rows.map((r) => r.email.toLowerCase()))];
  } catch (err) {
    console.error('[n8n] could not read the team list:', err instanceof Error ? err.message : err);
    return [];
  }
}

export interface AlertResult { ok: boolean; confirmationSent: boolean }

/** Send one alert. ok = n8n emailed the team; confirmationSent = the client's copy went out too.
 *  Records the attempt either way. */
export async function sendAlert(e: Enquiry): Promise<AlertResult> {
  const d = db(); if (!d) return { ok: false, confirmationSent: false };
  let confirmationSent = false;
  const url = getSecret('N8N_WEBHOOK_URL'), secret = getSecret('N8N_SHARED_SECRET');
  let error: string | null = null;
  if (!url || !secret) error = 'N8N_WEBHOOK_URL or N8N_SHARED_SECRET is not set';
  else {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-blooming-secret': secret },
        body: JSON.stringify(payload(e, await teamEmails())),
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) error = `n8n answered ${res.status}`;
      else confirmationSent = ((await res.json().catch(() => null)) as { confirmationSent?: boolean } | null)?.confirmationSent === true;
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
  }
  await d.update(schema.enquiries).set({
    notifiedAt: error ? null : new Date(),
    notifyAttempts: sql`${schema.enquiries.notifyAttempts} + 1`,
    notifyError: error,
    updatedAt: new Date(),
  }).where(eq(schema.enquiries.id, e.id));
  if (error) console.error(`[n8n] alert for ${e.ref} failed: ${error}`);
  return { ok: !error, confirmationSent };
}

/** Retry alerts that have not gone through yet (oldest first, a few at a time). */
export async function retryUnsentAlerts(limit = 5) {
  const d = db(); if (!d) return 0;
  const pending = await d.select().from(schema.enquiries)
    .where(and(isNull(schema.enquiries.notifiedAt), lt(schema.enquiries.notifyAttempts, MAX_ATTEMPTS)))
    .orderBy(asc(schema.enquiries.createdAt)).limit(limit);
  let sent = 0;
  for (const e of pending) if ((await sendAlert(e)).ok) sent++;
  return sent;
}

type HookName = 'N8N_RESET_WEBHOOK_URL' | 'N8N_SUMMARY_WEBHOOK_URL' | 'N8N_INVITE_WEBHOOK_URL';
export interface HookResult { ok: boolean; sent: boolean; error: string | null }

/** Calls one of the other n8n automations (password reset email, staff invite email, morning summary) with the shared secret.
 *  ok = n8n accepted it; sent = n8n says Gmail sent the email. Never throws. */
export async function callN8n(hook: HookName, body: unknown, timeoutMs = 8000): Promise<HookResult> {
  const url = getSecret(hook), secret = getSecret('N8N_SHARED_SECRET');
  if (!url || !secret) return { ok: false, sent: false, error: `${hook} or N8N_SHARED_SECRET is not set` };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-blooming-secret': secret },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { ok: false, sent: false, error: `n8n answered ${res.status}` };
    const data = (await res.json().catch(() => null)) as { sent?: boolean } | null;
    return { ok: true, sent: data?.sent === true, error: null };
  } catch (err) {
    return { ok: false, sent: false, error: err instanceof Error ? err.message : String(err) };
  }
}
