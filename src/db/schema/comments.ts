import {
  boolean,
  check,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { profiles } from "./schema";
import { reviews } from "./ratings";
import { collections } from "./social";

export const comments = pgTable(
  "comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reviewId: uuid("review_id").references(() => reviews.id, {
      onDelete: "cascade",
    }),
    collectionId: uuid("collection_id").references(() => collections.id, {
      onDelete: "cascade",
    }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => comments.id, {
      onDelete: "cascade",
    }),
    replyToUserId: uuid("reply_to_user_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    body: text("body").notNull(),
    containsSpoilers: boolean("contains_spoilers").notNull().default(false),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // Top-level review comments index
    index("comments_review_top_level_idx")
      .on(table.reviewId, table.createdAt.desc(), table.id)
      .where(sql`${table.parentId} IS NULL AND ${table.reviewId} IS NOT NULL`),

    // Top-level collection comments index
    index("comments_collection_top_level_idx")
      .on(table.collectionId, table.createdAt.desc(), table.id)
      .where(
        sql`${table.parentId} IS NULL AND ${table.collectionId} IS NOT NULL`
      ),

    // Replies index (oldest first for threads)
    index("comments_replies_idx")
      .on(table.parentId, table.createdAt.asc(), table.id)
      .where(sql`${table.parentId} IS NOT NULL`),

    // Reply-to user index
    index("comments_reply_to_user_id_idx")
      .on(table.replyToUserId)
      .where(sql`${table.replyToUserId} IS NOT NULL`),

    // Author index for profile / activity
    index("comments_author_idx").on(table.authorId, table.createdAt.desc()),

    // Target check: exactly one of review_id or collection_id must be set
    check(
      "comments_target_check",
      sql`(${table.reviewId} IS NOT NULL AND ${table.collectionId} IS NULL) OR (${table.reviewId} IS NULL AND ${table.collectionId} IS NOT NULL)`
    ),

    // Body check: 1 to 500 characters when active; empty string when tombstoned
    check(
      "comments_body_check",
      sql`(${table.deletedAt} IS NULL AND char_length(trim(${table.body})) >= 1 AND char_length(${table.body}) <= 500) OR (${table.deletedAt} IS NOT NULL AND ${table.body} = '')`
    ),

    // Reply-to user check: only replies (parent_id IS NOT NULL) can set reply_to_user_id
    check(
      "comments_reply_to_user_check",
      sql`${table.replyToUserId} IS NULL OR ${table.parentId} IS NOT NULL`
    ),
  ]
);

export type Comment = typeof comments.$inferSelect;
export type NewComment = typeof comments.$inferInsert;
