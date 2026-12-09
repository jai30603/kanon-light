import {
  pgTable,
  uuid,
  text,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { profiles } from "./schema";

export const userSuspensions = pgTable(
  "user_suspensions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    suspendedBy: uuid("suspended_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    suspendedAt: timestamp("suspended_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    liftedAt: timestamp("lifted_at", { withTimezone: true }),
    liftedBy: uuid("lifted_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    uniqueIndex("user_suspensions_active_unique_idx")
      .on(table.userId)
      .where(sql`lifted_at IS NULL`),
    index("user_suspensions_user_idx").on(
      table.userId,
      table.suspendedAt.desc()
    ),
  ]
);

export type UserSuspension = typeof userSuspensions.$inferSelect;
export type NewUserSuspension = typeof userSuspensions.$inferInsert;

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    targetType: text("target_type").notNull(), // 'user' | 'review' | 'post' | 'collection' | 'message' | 'news_item' | 'comment'
    targetId: uuid("target_id").notNull(),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("pending"), // 'pending' | 'resolved' | 'dismissed'
    resolvedBy: uuid("resolved_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("reports_status_created_at_idx").on(
      table.status,
      table.createdAt.desc()
    ),
    index("reports_reporter_id_idx").on(table.reporterId),
    index("reports_target_idx").on(table.targetType, table.targetId),
  ]
);

export type Report = typeof reports.$inferSelect;
export type NewReport = typeof reports.$inferInsert;

export const APP_SETTING_KEYS = [
  "comments_enabled",
  "collections_directory_enabled",
  "social_proof_enabled",
  "guest_feed_preview_count",
  "feed_prioritize_following",
  "feed_unseen_window_days",
  "seo_indexing_enabled",
  "permalink_pages_enabled",
  "taste_circle_config",
  "taste_card_config",
  "badges_config",
  "academy_config",
  "platform_features",
  "word_filter",
] as const;

export type AppSettingKeyName = (typeof APP_SETTING_KEYS)[number];
