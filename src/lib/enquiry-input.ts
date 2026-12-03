// The rules for the "Plan your event" form, checked on the server by /api/enquiry.
// Kept apart from the route (no database here) so tests can check them directly: tests/unit/enquiry-input.test.ts
import { z } from 'zod';
import { CALL_TIMES, EVENT_TYPES } from '../data/enquiry';

/** Optional text: empty becomes null; every message is one a visitor can act on. */
const opt = (max: number, what: string) => z.string({ error: `Check the ${what}.` }).trim()
  .max(max, `Please keep the ${what} under ${max} characters.`).optional().transform((v) => (v ? v : null));
const required = (message: string, max: number, what: string) => z.string({ error: message }).trim()
  .min(1, message).max(max, `Please keep the ${what} under ${max} characters.`);

/** YYYY-MM-DD for "today" in Nigeria, plus or minus whole years. */
export const lagosDay = (addYears = 0) => {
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

export const EnquiryInput = z.object({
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
export type EnquiryFields = z.infer<typeof EnquiryInput>;
