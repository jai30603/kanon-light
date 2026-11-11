import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(), // references auth.users(id) ON DELETE CASCADE in PostgreSQL
    username: varchar("username", { length: 20 }).notNull(),
    displayName: varchar("display_name", { length: 40 }),
    bio: varchar("bio", { length: 200 }),
    avatarColor: text("avatar_color").notNull().default("text-primary"),
    isPrivate: boolean("is_private").notNull().default(false),
    shareLikesWithFollowers: boolean("share_likes_with_followers")
      .notNull()
      .default(true),
    role: text("role").notNull().default("user"),
    isSuspended: boolean("is_suspended").notNull().default(false),
    searchIndexingOptOut: boolean("search_indexing_opt_out")
      .notNull()
      .default(false),
    tasteCircleOptOut: boolean("taste_circle_opt_out").notNull().default(false),
    tasteMatchNotifications: boolean("taste_match_notifications")
      .notNull()
      .default(false),
    tasteLastNotifiedAt: timestamp("taste_last_notified_at", {
      withTimezone: true,
    }),
    tasteRatingsChangedAt: timestamp("taste_ratings_changed_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
    tasteComputedAt: timestamp("taste_computed_at", { withTimezone: true }),
    feedSeenAt: timestamp("feed_seen_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("profiles_username_lower_idx").on(
      sql`lower(${table.username})`
    ),
  ]
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(), // e.g. "login:192.168.1.1", "signup:192.168.1.1"
  count: integer("count").notNull().default(1),
  lastRequest: timestamp("last_request", { withTimezone: true })
    .defaultNow()
    .notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type RateLimit = typeof rateLimits.$inferSelect;
