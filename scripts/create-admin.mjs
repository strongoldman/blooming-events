// Makes the first admin (the owner) for the staff area, or sets a new password for an existing admin.
// Run it yourself in a terminal:  npm run create-admin
// The password is typed here, hidden, and only its hash is saved. It is never shown, logged or sent anywhere else.
import { createInterface } from 'node:readline/promises';
import { randomBytes } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { hashPassword } from 'better-auth/crypto';

try { process.loadEnvFile('.env'); } catch { /* checked below */ }
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is missing from .env.'); process.exit(1); }
const sql = neon(process.env.DATABASE_URL);
const MIN = 10, MAX = 128;
const newId = () => randomBytes(24).toString('base64url');

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q) => (await rl.question(q)).trim();

/** Reads a line without showing what is typed (each character shows as *). */
function askHidden(q) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(q);
    rl.pause();
    stdin.setRawMode?.(true);
    stdin.resume();
    let value = '';
    const onData = (buf) => {
      for (const ch of buf.toString('utf8')) {
        if (ch === '\r' || ch === '\n') {
          stdin.off('data', onData); stdin.setRawMode?.(false); stdout.write('\n'); rl.resume();
          return resolve(value);
        }
        if (ch === '\u0003') { stdout.write('\n'); process.exit(130); }                 // Ctrl+C
        if (ch === '\u007f' || ch === '\b') { if (value) { value = value.slice(0, -1); stdout.write('\b \b'); } continue; }
        if (ch >= ' ') { value += ch; stdout.write('*'); }
      }
    };
    stdin.on('data', onData);
  });
}

async function askPassword() {
  for (;;) {
    const p1 = await askHidden(`Password (${MIN} or more characters, hidden): `);
    if (p1.length < MIN) { console.log(`Too short. Use at least ${MIN} characters; a short sentence is easiest to remember.`); continue; }
    if (p1.length > MAX) { console.log(`Too long. Keep it under ${MAX} characters.`); continue; }
    const p2 = await askHidden('Type it again: ');
    if (p1 !== p2) { console.log('Those did not match. Try again.'); continue; }
    return p1;
  }
}

try {
  console.log('\nBlooming Events: staff area admin\n');
  const email = (await ask('Email the admin signs in with: ')).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('That does not look like an email address.');

  const [existing] = await sql`select id, name, role from users where email = ${email}`;
  if (existing) {
    if (existing.role !== 'admin') throw new Error('That person is on the team as staff, not admin.');
    const yes = (await ask(`${existing.name} is already an admin. Set a new password and sign them out everywhere? (y/N) `)).toLowerCase();
    if (yes !== 'y') { console.log('Nothing changed.'); process.exit(0); }
    const hash = await hashPassword(await askPassword());
    const now = new Date();
    const updated = await sql`update accounts set password = ${hash}, updated_at = ${now} where user_id = ${existing.id} and provider_id = 'credential' returning id`;
    if (!updated.length) await sql`insert into accounts (id, account_id, provider_id, user_id, password, created_at, updated_at) values (${newId()}, ${existing.id}, 'credential', ${existing.id}, ${hash}, ${now}, ${now})`;
    await sql`delete from sessions where user_id = ${existing.id}`;
    console.log('\nDone. New password saved and old sign-ins ended. Sign in at /staff/login.');
  } else {
    const [{ n }] = await sql`select count(*)::int n from users where role = 'admin'`;
    if (n > 0) throw new Error('An admin already exists. Invite other people from the Team page (/admin) instead.');
    const name = await ask('Name shown on notes (for example "Mrs Osas"): ');
    if (!name || name.length > 80) throw new Error('Add a name (up to 80 characters).');
    const hash = await hashPassword(await askPassword());
    const userId = newId(), now = new Date();
    await sql.transaction([
      sql`insert into users (id, name, email, email_verified, role, created_at, updated_at) values (${userId}, ${name}, ${email}, false, 'admin', ${now}, ${now})`,
      sql`insert into accounts (id, account_id, provider_id, user_id, password, created_at, updated_at) values (${newId()}, ${userId}, 'credential', ${userId}, ${hash}, ${now}, ${now})`,
    ]);
    console.log(`\nDone. ${name} is the admin. Sign in at /staff/login.`);
  }
} catch (err) {
  console.error('\n' + (err instanceof Error ? err.message : String(err)));
  process.exitCode = 1;
} finally {
  rl.close();
}
