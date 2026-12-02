import { pgTable, uuid, text, date, integer, bigint, boolean, timestamp, index } from 'drizzle-orm/pg-core';

/** Every "Plan your event" request. Saved first, so no enquiry is lost even if the team alert fails. */
export const enquiries = pgTable('enquiries', {
  id: uuid('id').primaryKey().defaultRandom(),
  ref: text('ref').notNull().unique(),                    // short reference the team and client can quote, e.g. BE-7K3Q9P
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  eventType: text('event_type').notNull(),                // Wedding | Birthday | Tribute or memorial | Other event
  eventOther: text('event_other'),                        // what the event is, when "Other event"
  eventDate: date('event_date'),
  location: text('location'),
  guests: text('guests'),
  callTime: text('call_time'),                            // best time to call: Morning | Afternoon; null = any time in the day
  status: text('status').notNull().default('new'),        // new, replied, in_discussion, deposit_received, booked, closed
  sourcePage: text('source_page'),                        // the page the form was sent from
  ipHash: text('ip_hash'),                                // salted hash, only for spam limits (no raw IP stored)
  notifiedAt: timestamp('notified_at', { withTimezone: true }),   // when n8n accepted the team alert
  notifyAttempts: integer('notify_attempts').notNull().default(0),
  notifyError: text('notify_error'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('enquiries_created_idx').on(t.createdAt),
  index('enquiries_unnotified_idx').on(t.notifiedAt),
  index('enquiries_ip_idx').on(t.ipHash, t.createdAt),
]);

export type Enquiry = typeof enquiries.$inferSelect;

// ---------------------------------------------------------------------------------------------
// Staff area. Only the team signs in; visitors never have accounts.
// users / sessions / accounts / verifications / rate_limits are Better Auth's tables
// (property names must match Better Auth's field names; column names are ours).
// ---------------------------------------------------------------------------------------------

/** A member of the team. role: "admin" (can invite and remove staff) or "staff". */
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  role: text('role').notNull().default('staff'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** A signed-in browser. Deleted on sign-out, on expiry, and when the person is removed. */
export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('sessions_user_idx').on(t.userId)]);

/** How a person signs in. For us always providerId "credential" with a hashed password (never the password itself). */
export const accounts = pgTable('accounts', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('accounts_user_idx').on(t.userId)]);

/** Short-lived codes Better Auth keeps (for example password reset, later). */
export const verifications = pgTable('verifications', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('verifications_identifier_idx').on(t.identifier)]);

/** Sign-in attempt counters, so password guessing is slowed down even across server restarts. */
export const rateLimits = pgTable('rate_limits', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});

/** An invitation link for a new team member: one use, expires after 7 days. Only a hash of the link's token is kept. */
export const staffInvites = pgTable('staff_invites', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull(),                         // lower-case; the new account gets exactly this email
  name: text('name').notNull(),
  role: text('role').notNull().default('staff'),
  tokenHash: text('token_hash').notNull().unique(),       // sha256 of the token in the link
  invitedBy: text('invited_by').references(() => users.id, { onDelete: 'set null' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('staff_invites_email_idx').on(t.email)]);

/** A note a team member writes on an enquiry (for example "called, will send mood board Friday"). */
export const enquiryNotes = pgTable('enquiry_notes', {
  id: uuid('id').primaryKey().defaultRandom(),
  enquiryId: uuid('enquiry_id').notNull().references(() => enquiries.id, { onDelete: 'cascade' }),
  authorId: text('author_id').references(() => users.id, { onDelete: 'set null' }),
  authorName: text('author_name').notNull(),              // kept even if the person later leaves the team
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('enquiry_notes_enquiry_idx').on(t.enquiryId, t.createdAt)]);

/** History of an enquiry: who changed the stage or added a note, and when. Never edited, only added to. */
export const enquiryEvents = pgTable('enquiry_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  enquiryId: uuid('enquiry_id').notNull().references(() => enquiries.id, { onDelete: 'cascade' }),
  actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
  actorName: text('actor_name').notNull(),
  kind: text('kind').notNull(),                           // "stage" | "note"
  fromStatus: text('from_status'),
  toStatus: text('to_status'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('enquiry_events_enquiry_idx').on(t.enquiryId, t.createdAt)]);

export type StaffUser = typeof users.$inferSelect;
export type EnquiryNote = typeof enquiryNotes.$inferSelect;
export type EnquiryEvent = typeof enquiryEvents.$inferSelect;
