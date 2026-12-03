// The server's checks on the Plan your event form (src/lib/enquiry-input.ts).
import { describe, it, expect } from 'vitest';
import { EnquiryInput, lagosDay } from '../../src/lib/enquiry-input';

const good = { name: 'Ada Obi', phone: '0803 000 0000', email: 'ada@example.com', type: 'Wedding' };
const firstError = (input: object) => {
  const r = EnquiryInput.safeParse(input);
  return r.success ? null : { field: String(r.error.issues[0]?.path[0]), message: r.error.issues[0]?.message };
};

describe('Plan your event: server checks', () => {
  it('accepts the three required details and fills the rest with empty values', () => {
    const r = EnquiryInput.parse(good);
    expect(r).toMatchObject({ ...good, other: null, date: null, location: null, guests: null, callTime: null });
  });

  it('trims spaces', () => {
    expect(EnquiryInput.parse({ ...good, name: '  Ada Obi  ' }).name).toBe('Ada Obi');
  });

  it.each([
    [{ ...good, name: '' }, 'name', 'Add your name so we know who to reply to.'],
    [{ ...good, name: '   ' }, 'name', 'Add your name so we know who to reply to.'],
    [{ ...good, phone: '0803' }, 'phone', 'Add a phone or WhatsApp number we can reach you on.'],
    [{ ...good, email: '' }, 'email', 'Add your email so we can send you a copy of your request.'],
    [{ ...good, email: 'ada@' }, 'email', 'Check your email address, for example name@gmail.com.'],
    [{ ...good, type: 'Concert' }, 'type', 'Choose the type of event.'],
    [{ ...good, type: 'Other event' }, 'other', 'Tell us a little about your event, for example "anniversary dinner".'],
    [{ ...good, callTime: 'Midnight' }, 'callTime', 'Choose a time from the list.'],
    [{ ...good, name: 'A'.repeat(121) }, 'name', 'Please keep the name under 120 characters.'],
  ])('refuses %o with a message the visitor can act on', (input, field, message) => {
    expect(firstError(input)).toEqual({ field, message });
  });

  it('accepts +234 numbers and numbers with spaces or dashes', () => {
    for (const phone of ['+234 803 000 0000', '0803-000-0000', '08030000000']) expect(firstError({ ...good, phone })).toBeNull();
  });

  it('accepts "Other event" with a description', () => {
    expect(EnquiryInput.parse({ ...good, type: 'Other event', other: 'Anniversary dinner' }).other).toBe('Anniversary dinner');
  });

  describe('event date (Nigerian time)', () => {
    it('accepts today and a date within five years', () => {
      expect(firstError({ ...good, date: lagosDay() })).toBeNull();
      expect(firstError({ ...good, date: lagosDay(4) })).toBeNull();
    });
    it('refuses a date that has passed', () => {
      expect(firstError({ ...good, date: '2020-01-01' })?.message).toMatch(/That date has passed/);
    });
    it('refuses a date more than five years ahead', () => {
      expect(firstError({ ...good, date: lagosDay(6) })?.message).toMatch(/within the next five years/);
    });
    it('refuses a day that does not exist', () => {
      expect(firstError({ ...good, date: '2027-02-31' })?.message).toBe('Choose the date from the calendar.');
      expect(firstError({ ...good, date: 'next Saturday' })?.message).toBe('Choose the date from the calendar.');
    });
  });

  it('lets the hidden spam-trap field through so the route can quietly ignore bots', () => {
    expect(EnquiryInput.parse({ ...good, company: 'Spam Ltd' }).company).toBe('Spam Ltd');
  });

  it('keeps at most 200 characters of the page address', () => {
    expect(EnquiryInput.parse({ ...good, page: '/'.padEnd(500, 'x') }).page).toHaveLength(200);
  });
});
