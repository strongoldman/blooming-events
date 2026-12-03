// Where to send staff after signing in. Separate from auth.ts (no database) so tests can check it: tests/unit/safe-next.test.ts
/** Only a path on this site ("/staff/..."), never a full or protocol-relative URL, so sign-in can't bounce people elsewhere. */
export function safeNext(next: string | null | undefined, fallback = '/staff') {
  if (!next || !/^\/(?![/\\])/.test(next) || /[\r\n\t]/.test(next)) return fallback;
  return next;
}
