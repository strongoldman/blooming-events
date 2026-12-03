// After signing in, staff are only ever sent to a page on this site (src/lib/safe-next.ts).
import { describe, it, expect } from 'vitest';
import { safeNext } from '../../src/lib/safe-next';

describe('where staff go after signing in', () => {
  it.each(['/staff', '/staff/enquiries/BE-7K3Q9P', '/admin?tab=team'])('allows a page on this site: %s', (next) => {
    expect(safeNext(next)).toBe(next);
  });

  it.each([
    'https://evil.example/staff',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    'staff',
    '/staff\r\nSet-Cookie: x=1',
    '',
    null,
    undefined,
  ])('sends %j to the staff home instead', (next) => {
    expect(safeNext(next)).toBe('/staff');
  });
});
