// Helpers used across the staff area (src/lib/staff.ts).
import { describe, it, expect } from 'vitest';
import { intlPhone, initials, isStage, stageLabel, hashToken, newToken, fmtDay, eventWords, firstName } from '../../src/lib/staff';

describe('staff helpers', () => {
  it.each([
    ['0803 000 0000', '2348030000000'],
    ['+234 803 000 0000', '2348030000000'],
    ['234-803-000-0000', '2348030000000'],
  ])('turns %s into a number for call and WhatsApp links', (input, out) => {
    expect(intlPhone(input)).toBe(out);
  });

  it('makes monogram initials', () => {
    expect(initials('Ada Obi')).toBe('AO');
    expect(initials('  esosa  ')).toBe('E');
    expect(initials('')).toBe('·');
  });

  it('knows only the real enquiry stages', () => {
    expect(isStage('booked')).toBe(true);
    expect(isStage('paid')).toBe(false);
    expect(stageLabel('deposit_received')).toBe('Deposit received');
  });

  it('keeps only a hash of invite tokens, and tokens are never repeated', () => {
    const a = newToken(), b = newToken();
    expect(a).not.toBe(b);
    // letters and digits only, so email apps and phones can't cut the link short
    for (let i = 0; i < 200; i++) expect(newToken()).toMatch(/^[A-Za-z0-9]{43}$/);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).toBe(hashToken(a));
    expect(hashToken(a)).not.toContain(a);
  });

  it('shows an event day without shifting it across midnight', () => {
    expect(fmtDay('2027-06-20')).toBe('Sun, 20 Jun 2027');
  });

  it('words the event type for messages', () => {
    expect(eventWords('Wedding', null)).toBe('wedding');
    expect(eventWords('Other event', 'Anniversary dinner')).toBe('Anniversary dinner');
    expect(eventWords('Other event', null)).toBe('event');
    expect(firstName(' Ada  Obi ')).toBe('Ada');
  });
});
