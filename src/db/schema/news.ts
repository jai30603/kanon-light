import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { profiles } from "./schema";

export const newsItems = pgTable(
  "news_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sourceType: text("source_type").notNull(),
    headline: text("headline").notNull(),
    excerpt: text("excerpt"),
    sourceName: text("source_name").notNull(),
    sourceUrl: text("source_url"),
    submittedBy: uuid("submitted_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    status: text("status").notNull().default("approved"),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("news_items_status_published_at_idx").on(
      table.status,
      table.publishedAt.desc()
    ),
    index("news_items_submitted_by_idx").on(table.submittedBy),
    uniqueIndex("news_items_rss_source_url_idx")
      .on(table.sourceUrl)
      .where(
        sql`${table.sourceType} = 'rss' AND ${table.sourceUrl} IS NOT NULL`
      ),
    check(
      "news_items_source_type_check",
      sql`${table.sourceType} IN ('rss', 'user', 'admin')`
    ),
    check(
      "news_items_status_check",
      sql`${table.status} IN ('pending', 'approved', 'rejected')`
    ),
    check(
      "news_items_headline_length_check",
      sql`char_length(${table.headline}) >= 1 AND char_length(${table.headline}) <= 200`
    ),
    check(
      "news_items_excerpt_length_check",
      sql`${table.excerpt} IS NULL OR char_length(${table.excerpt}) <= 500`
    ),
    check(
      "news_items_source_url_check",
      sql`(${table.sourceType} = 'admin') OR (${table.sourceUrl} IS NOT NULL AND char_length(${table.sourceUrl}) >= 1)`
    ),
  ]
);

export type NewsItemRow = typeof newsItems.$inferSelect;
export type InsertNewsItemRow = typeof newsItems.$inferInsert;
