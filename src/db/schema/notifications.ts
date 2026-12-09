import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { profiles } from "./schema";
import { follows, posts, collections } from "./social";
import { reviews } from "./ratings";
import { titles } from "./catalog";
import { comments } from "./comments";
import { conversations } from "./chats";

export const notificationTypeEnum = [
  "follow_request",
  "follow_accepted",
  "new_follower",
  "review_like",
  "post_like",
  "comment",
  "reply",
  "message",
  "collection_like",
  "taste_matches",
  "club_reply",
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
    commentId: uuid("comment_id").references(() => comments.id, {
      onDelete: "cascade",
    }),
    postId: uuid("post_id").references(() => posts.id, {
      onDelete: "cascade",
    }),
    conversationId: uuid("conversation_id").references(() => conversations.id, {
      onDelete: "cascade",
    }),
    collectionId: uuid("collection_id").references(() => collections.id, {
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
    index("notifications_comment_id_idx").on(table.commentId),
    index("notifications_post_id_idx").on(table.postId),
    index("notifications_recipient_conversation_idx").on(
      table.recipientId,
      table.conversationId
    ),
    uniqueIndex("notifications_unique_post_like_idx")
      .on(table.recipientId, table.actorId, table.postId)
      .where(sql`${table.type} = 'post_like'`),
    index("notifications_collection_id_idx").on(table.collectionId),
    uniqueIndex("notifications_unique_collection_like_idx")
      .on(table.recipientId, table.actorId, table.collectionId)
      .where(sql`${table.type} = 'collection_like'`),
    check(
      "notifications_type_check",
      sql`${table.type} IN ('follow_request', 'follow_accepted', 'new_follower', 'review_like', 'post_like', 'comment', 'reply', 'message', 'collection_like', 'taste_matches')`
    ),
    check(
      "notifications_type_refs_check",
      sql`
        (${table.type} IN ('follow_request', 'follow_accepted', 'new_follower') AND ${table.followId} IS NOT NULL)
        OR
        (${table.type} = 'review_like' AND ${table.reviewId} IS NOT NULL AND ${table.titleId} IS NOT NULL)
        OR
        (${table.type} = 'post_like' AND ${table.postId} IS NOT NULL)
        OR
        (${table.type} IN ('comment', 'reply') AND ${table.commentId} IS NOT NULL)
        OR
        (${table.type} = 'collection_like' AND ${table.collectionId} IS NOT NULL)
        OR
        (
          ${table.type} = 'message'
          AND ${table.conversationId} IS NOT NULL
          AND ${table.actorId} IS NOT NULL
          AND ${table.followId} IS NULL
          AND ${table.reviewId} IS NULL
          AND ${table.titleId} IS NULL
          AND ${table.commentId} IS NULL
          AND ${table.postId} IS NULL
          AND ${table.collectionId} IS NULL
        )
        OR
        (${table.type} = 'taste_matches')
      `
    ),
  ]
);

export type NotificationRecord = typeof notifications.$inferSelect;
export type NewNotificationRecord = typeof notifications.$inferInsert;
