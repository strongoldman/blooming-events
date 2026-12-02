import { pgTable, uuid, text, date, integer, timestamp, index } from 'drizzle-orm/pg-core';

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
  ideas: text('ideas'),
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
