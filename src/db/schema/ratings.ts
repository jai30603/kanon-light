import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { titles } from "./catalog";
import { profiles } from "./schema";

// 1. Ratings Table
export const ratings = pgTable(
  "ratings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    verdict: smallint("verdict").notNull(), // 1: Skip, 2: Not for Me, 3: One Time, 4: Solid, 5: Masterpiece, 6: Goated
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("ratings_user_title_unique_idx").on(
      table.userId,
      table.titleId
    ),
    index("ratings_title_user_verdict_idx").on(table.titleId, table.userId),
  ]
);

// 2. Library Entries Table
export const libraryEntries = pgTable(
  "library_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    status: text("status").notNull(), // 'watching' | 'completed' | 'plan_to' | 'on_hold' | 'dropped'
    progress: integer("progress"), // episode/chapter number >= 0
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("library_entries_user_title_unique_idx").on(
      table.userId,
      table.titleId
    ),
  ]
);

// 3. User Text Reviews Table
export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    verdict: smallint("verdict").notNull(), // Denormalized verdict at time of review
    body: text("body").notNull(),
    containsSpoilers: boolean("contains_spoilers").notNull().default(false),
    likeCount: integer("like_count").notNull().default(0),
    commentCount: integer("comment_count").notNull().default(0),
    commentsDisabled: boolean("comments_disabled").notNull().default(false),
    commentsAdminLocked: boolean("comments_admin_locked")
      .notNull()
      .default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("reviews_user_title_unique_idx").on(
      table.userId,
      table.titleId
    ),
  ]
);

// 4. Review Likes Table
export const reviewLikes = pgTable(
  "review_likes",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    reviewId: uuid("review_id")
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.reviewId] })]
);

// 5. Titles Verdict Summary Table (Trigger-maintained denormalized aggregation)
export const titlesVerdictSummary = pgTable("titles_verdict_summary", {
  titleId: uuid("title_id")
    .primaryKey()
    .references(() => titles.id, { onDelete: "cascade" }),
  v1Count: integer("v1_count").notNull().default(0),
  v2Count: integer("v2_count").notNull().default(0),
  v3Count: integer("v3_count").notNull().default(0),
  v4Count: integer("v4_count").notNull().default(0),
  v5Count: integer("v5_count").notNull().default(0),
  v6Count: integer("v6_count").notNull().default(0),
  totalCount: integer("total_count").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type Rating = typeof ratings.$inferSelect;
export type NewRating = typeof ratings.$inferInsert;
export type LibraryEntryRow = typeof libraryEntries.$inferSelect;
export type NewLibraryEntry = typeof libraryEntries.$inferInsert;
export type ReviewRow = typeof reviews.$inferSelect;
export type NewReview = typeof reviews.$inferInsert;
export type ReviewLike = typeof reviewLikes.$inferSelect;
export type TitleVerdictSummary = typeof titlesVerdictSummary.$inferSelect;
