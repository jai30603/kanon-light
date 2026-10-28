import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { profiles } from "./schema";
import { titles } from "./catalog";
import { reviews } from "./ratings";

// 1. Follows Table (with request/approval state for private profiles)
export const follows = pgTable(
  "follows",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    followerId: uuid("follower_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    followingId: uuid("following_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("accepted"), // 'pending' | 'accepted'
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("follows_follower_following_unique_idx").on(
      table.followerId,
      table.followingId
    ),
    check(
      "follows_no_self_follow",
      sql`${table.followerId} != ${table.followingId}`
    ),
    check(
      "follows_status_check",
      sql`${table.status} IN ('pending', 'accepted')`
    ),
  ]
);

// 2. Collections Table
export const collections = pgTable(
  "collections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    name: text("name").notNull(), // max 60 chars
    description: text("description"), // max 300 chars
    isPublic: boolean("is_public").notNull().default(true),
    coverTitleId: uuid("cover_title_id").references(() => titles.id, {
      onDelete: "set null",
    }),
    likeCount: integer("like_count").notNull().default(0),
    commentCount: integer("comment_count").notNull().default(0),
    commentsDisabled: boolean("comments_disabled").notNull().default(false),
    commentsAdminLocked: boolean("comments_admin_locked")
      .notNull()
      .default(false),
    directoryUnlisted: boolean("directory_unlisted").notNull().default(false),
    adminHiddenFromDirectory: boolean("admin_hidden_from_directory")
      .notNull()
      .default(false),
    featuredAt: timestamp("featured_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("collections_user_id_idx").on(table.userId),
    index("collections_featured_at_idx").on(table.featuredAt),
  ]
);

// 3. Collection Items Table (ordered entries inside collections)
export const collectionItems = pgTable(
  "collection_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    collectionId: uuid("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    addedAt: timestamp("added_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("collection_items_unique_idx").on(
      table.collectionId,
      table.titleId
    ),
  ]
);

// 4. Public Timeline Posts Table (reviews, collection shares, badges, verdict shares, and text posts)
export const posts = pgTable(
  "posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    postType: text("post_type").notNull(), // 'review' | 'collection_share' | 'badge' | 'verdict_share' | 'text_post'
    reviewId: uuid("review_id").references(() => reviews.id, {
      onDelete: "cascade",
    }),
    collectionId: uuid("collection_id").references(() => collections.id, {
      onDelete: "cascade",
    }),
    badgeKey: text("badge_key"), // reserved for future badge gamification
    sharedTitleId: uuid("shared_title_id").references(() => titles.id, {
      onDelete: "cascade",
    }),
    body: text("body"), // for text_post (1-500 chars)
    likeCount: integer("like_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "posts_type_check",
      sql`${table.postType} IN ('review', 'collection_share', 'badge', 'verdict_share', 'text_post')`
    ),
    check(
      "posts_payload_check",
      sql`(
        (${table.postType} = 'review' AND ${table.reviewId} IS NOT NULL AND ${table.collectionId} IS NULL AND ${table.badgeKey} IS NULL AND ${table.sharedTitleId} IS NULL AND ${table.body} IS NULL) OR
        (${table.postType} = 'collection_share' AND ${table.collectionId} IS NOT NULL AND ${table.reviewId} IS NULL AND ${table.badgeKey} IS NULL AND ${table.sharedTitleId} IS NULL AND ${table.body} IS NULL) OR
        (${table.postType} = 'badge' AND ${table.badgeKey} IS NOT NULL AND ${table.reviewId} IS NULL AND ${table.collectionId} IS NULL AND ${table.sharedTitleId} IS NULL AND ${table.body} IS NULL) OR
        (${table.postType} = 'verdict_share' AND ${table.sharedTitleId} IS NOT NULL AND ${table.reviewId} IS NULL AND ${table.collectionId} IS NULL AND ${table.badgeKey} IS NULL AND ${table.body} IS NULL) OR
        (${table.postType} = 'text_post' AND ${table.body} IS NOT NULL AND ${table.reviewId} IS NULL AND ${table.collectionId} IS NULL AND ${table.badgeKey} IS NULL AND ${table.sharedTitleId} IS NULL)
      )`
    ),
  ]
);

// 5. Post Likes Table (Universal Likes for non-review posts: text_post, collection_share, verdict_share)
export const postLikes = pgTable(
  "post_likes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("post_likes_post_user_unique_idx").on(
      table.postId,
      table.userId
    ),
  ]
);

// 6. Collection Likes Table
export const collectionLikes = pgTable(
  "collection_likes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    collectionId: uuid("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("collection_likes_collection_user_unique_idx").on(
      table.collectionId,
      table.userId
    ),
    index("collection_likes_collection_created_idx").on(
      table.collectionId,
      table.createdAt.desc()
    ),
    index("collection_likes_user_created_idx").on(
      table.userId,
      table.createdAt.desc()
    ),
  ]
);

// 7. Title Favorites Table
export const titleFavorites = pgTable(
  "title_favorites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("title_favorites_title_user_unique_idx").on(
      table.titleId,
      table.userId
    ),
    index("title_favorites_title_user_idx").on(table.titleId, table.userId),
    index("title_favorites_user_created_idx").on(
      table.userId,
      table.createdAt.desc()
    ),
  ]
);

export type Follow = typeof follows.$inferSelect;
export type NewFollow = typeof follows.$inferInsert;
export type Collection = typeof collections.$inferSelect;
export type NewCollection = typeof collections.$inferInsert;
export type CollectionItem = typeof collectionItems.$inferSelect;
export type NewCollectionItem = typeof collectionItems.$inferInsert;
export type Post = typeof posts.$inferSelect;
export type NewPost = typeof posts.$inferInsert;
export type PostLike = typeof postLikes.$inferSelect;
export type NewPostLike = typeof postLikes.$inferInsert;
export type CollectionLike = typeof collectionLikes.$inferSelect;
export type NewCollectionLike = typeof collectionLikes.$inferInsert;
export type TitleFavorite = typeof titleFavorites.$inferSelect;
export type NewTitleFavorite = typeof titleFavorites.$inferInsert;
