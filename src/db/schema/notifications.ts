import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { profiles } from "./schema";
import { follows } from "./social";
import { reviews } from "./ratings";
import { titles } from "./catalog";

export const notificationTypeEnum = [
  "follow_request",
  "follow_accepted",
  "new_follower",
  "review_like",
] as const;

export type NotificationType = (typeof notificationTypeEnum)[number];

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => profiles.id, {
      onDelete: "cascade",
    }),
    type: text("type", { enum: notificationTypeEnum }).notNull(),
    followId: uuid("follow_id").references(() => follows.id, {
      onDelete: "cascade",
    }),
    reviewId: uuid("review_id").references(() => reviews.id, {
      onDelete: "cascade",
    }),
    titleId: uuid("title_id").references(() => titles.id, {
      onDelete: "cascade",
    }),
    isRead: boolean("is_read").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("notifications_recipient_created_idx").on(
      table.recipientId,
      table.createdAt.desc()
    ),
    index("notifications_recipient_is_read_idx").on(
      table.recipientId,
      table.isRead
    ),
    check(
      "notifications_type_check",
      sql`${table.type} IN ('follow_request', 'follow_accepted', 'new_follower', 'review_like')`
    ),
    check(
      "notifications_type_refs_check",
      sql`
        (${table.type} IN ('follow_request', 'follow_accepted', 'new_follower') AND ${table.followId} IS NOT NULL)
        OR
        (${table.type} = 'review_like' AND ${table.reviewId} IS NOT NULL AND ${table.titleId} IS NOT NULL)
      `
    ),
  ]
);

export type NotificationRecord = typeof notifications.$inferSelect;
export type NewNotificationRecord = typeof notifications.$inferInsert;
