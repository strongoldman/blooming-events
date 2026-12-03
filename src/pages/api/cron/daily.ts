// GET /api/cron/daily: the morning summary. Vercel Cron calls it once a day (vercel.json, 06:00 UTC = 07:00 in
// Nigeria) with "Authorization: Bearer <CRON_SECRET>". It first retries any enquiry alerts that did not go out,
// then gathers new, waiting, gone-quiet and upcoming enquiries from Neon and hands them to n8n, which emails
// the team.
// Nothing is sent on a day with nothing to report.
import type { APIRoute } from 'astro';
import { and, asc, between, eq, gt, inArray, isNull, lte, ne, count, sql } from 'drizzle-orm';
import { timingSafeEqual } from 'node:crypto';
import { getSecret } from 'astro:env/server';
import { db, schema } from '../../../lib/db';
import { callN8n, retryUnsentAlerts, teamEmails } from '../../../lib/n8n';
import { ago, stageLabel, todayLong } from '../../../lib/staff';

export const prerender = false;

/** Replied or in discussion, and nobody has changed the stage or added a note for this many days. */
const QUIET_DAYS = 5;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/** Same length and same bytes, compared in constant time. */
const sameSecret = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** YYYY-MM-DD in Nigeria, `days` from today. */
const lagosDay = (days = 0) => {
  const d = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date()) + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const GET: APIRoute = async ({ request }) => {
  const secret = getSecret('CRON_SECRET');
  const given = request.headers.get('authorization') ?? '';
  if (!secret || !sameSecret(given, `Bearer ${secret}`)) return json({ ok: false }, 401);
  const d = db();
  if (!d) return json({ ok: false, error: 'database not connected' }, 503);

  const E = schema.enquiries;
  const retried = await retryUnsentAlerts(10);
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const pick = { ref: E.ref, name: E.name, eventType: E.eventType, eventOther: E.eventOther, eventDate: E.eventDate, callTime: E.callTime, status: E.status, createdAt: E.createdAt };
  // Last time a person touched the enquiry: its newest stage change or note (every one is in enquiry_events).
  const EV = schema.enquiryEvents;
  const lastTouch = sql<string>`coalesce((select max(${EV.createdAt}) from ${EV} where ${EV.enquiryId} = ${E.id}), ${E.createdAt})`;
  const lastBy = sql<string | null>`(select ${EV.actorName} from ${EV} where ${EV.enquiryId} = ${E.id} order by ${EV.createdAt} desc limit 1)`;

  const [fresh, waiting, quiet, upcoming, [{ unsent }]] = await Promise.all([
    d.select(pick).from(E).where(and(gt(E.createdAt, dayAgo), ne(E.status, 'closed'))).orderBy(asc(E.createdAt)).limit(30),
    d.select(pick).from(E).where(and(eq(E.status, 'new'), lte(E.createdAt, dayAgo))).orderBy(asc(E.createdAt)).limit(30),
    d.select({ ...pick, lastTouch, lastBy }).from(E)
      .where(and(inArray(E.status, ['replied', 'in_discussion']), sql`${lastTouch} <= now() - make_interval(days => ${QUIET_DAYS})`))
      .orderBy(asc(lastTouch)).limit(30),
    d.select(pick).from(E)
      .where(and(inArray(E.status, ['in_discussion', 'deposit_received', 'booked']), between(E.eventDate, lagosDay(0), lagosDay(14))))
      .orderBy(asc(E.eventDate)).limit(30),
    d.select({ unsent: count() }).from(E).where(and(isNull(E.notifiedAt), ne(E.status, 'closed'))),
  ]);

  if (!fresh.length && !waiting.length && !quiet.length && !upcoming.length && !unsent) {
    return json({ ok: true, sent: false, reason: 'nothing to report', retried });
  }

  const site = getSecret('BETTER_AUTH_URL');
  const r = await callN8n('N8N_SUMMARY_WEBHOOK_URL', {
    today: todayLong(),
    newEnquiries: fresh,
    waiting: waiting.map((e) => ({ ...e, age: ago(e.createdAt) })),
    goneQuiet: quiet.map(({ lastTouch: at, lastBy: by, ...e }) => ({
      ...e, stage: stageLabel(e.status), quietDays: Math.floor((Date.now() - new Date(at).getTime()) / 86_400_000), lastBy: by,
    })),
    quietDays: QUIET_DAYS,
    upcoming: upcoming.map((e) => ({ ...e, stage: stageLabel(e.status) })),
    unsentAlerts: unsent,
    teamEmails: await teamEmails(),
    staffUrl: site ? site.replace(/\/+$/, '') : null,
  }, 15000);
  if (!r.ok || !r.sent) console.error(`[cron] morning summary not sent: ${r.error ?? 'Gmail did not confirm'}`);
  return json({ ok: r.ok, sent: r.sent, counts: { new: fresh.length, waiting: waiting.length, quiet: quiet.length, upcoming: upcoming.length, unsent }, retried }, r.ok ? 200 : 502);
};
