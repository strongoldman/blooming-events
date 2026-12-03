// Shared helpers for the staff area: enquiry stages, Nigerian-time formatting and contact links.
import { createHash, randomBytes } from 'node:crypto';

export const STAGES = [
  { id: 'new', label: 'New' },
  { id: 'replied', label: 'Replied' },
  { id: 'in_discussion', label: 'In discussion' },
  { id: 'deposit_received', label: 'Deposit received' },
  { id: 'booked', label: 'Booked' },
  { id: 'closed', label: 'Closed' },
] as const;
export type StageId = (typeof STAGES)[number]['id'];
export const isStage = (v: unknown): v is StageId => STAGES.some((s) => s.id === v);
export const stageLabel = (id: string) => STAGES.find((s) => s.id === id)?.label ?? id;

const TZ = 'Africa/Lagos';
/** "2 Dec 2026, 4:05 pm" in Nigerian time. */
export const fmtDateTime = (d: Date | string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(d));
/** "Sun, 20 Jun 2027" for an event day stored as YYYY-MM-DD (no timezone shift). */
export const fmtDay = (ymd: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ymd + 'T00:00:00Z'));
/** Whole days from today (Nigeria) to an event day; negative when it has passed. */
export const daysUntil = (ymd: string) => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
  return Math.round((Date.parse(ymd + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86_400_000);
};
/** "just now", "5 min ago", "3 h ago", "2 days ago", then the date. */
export const ago = (d: Date | string) => {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86_400) { const n = Math.floor(s / 86_400); return `${n} day${n > 1 ? 's' : ''} ago`; }
  return fmtDateTime(d).replace(/,.*$/, '');
};

/** 0803 000 0000 / +234 803... / 234803... → 2348030000000 (for tel: and wa.me links). */
export const intlPhone = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('234') ? digits : digits.startsWith('0') ? '234' + digits.slice(1) : digits;
};
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';
export const eventWords = (type: string, other: string | null) => (type === 'Other event' ? other || 'event' : type.toLowerCase());

/** A one-use token for links (invites): the link carries the token, the database keeps only its hash.
 *  43 letters and digits (about 256 bits). No "-" or "_": email apps and phones cut links at those,
 *  and a cut link shows "This link doesn't work". */
const TOKEN_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export const newToken = () => {
  let out = '';
  while (out.length < 43) for (const b of randomBytes(48)) if (b < 248 && out.length < 43) out += TOKEN_CHARS[b % 62];   // 248 = 4 × 62: no bias
  return out;
};
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
/** "Ada Obi" → "AO" (for the monogram circles). */
export const initials = (name: string) => name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '·';
/** "Wednesday 3 December" today in Nigeria. */
export const todayLong = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
