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
import { posts } from "./social";

// 1. User Blocks Table
export const blocks = pgTable(
  "blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("blocks_blocker_blocked_unique_idx").on(
      table.blockerId,
      table.blockedId
    ),
    check(
      "blocks_no_self_block",
      sql`${table.blockerId} != ${table.blockedId}`
    ),
  ]
);

// 2. Conversations Table (1-on-1 Direct Messages or Group Chats)
export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: text("type").notNull(), // 'direct' | 'group'
    name: text("name"), // null for direct, max 60 chars for group
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "conversations_type_check",
      sql`${table.type} IN ('direct', 'group')`
    ),
  ]
);

// 3. Conversation Participants Table (membership, roles, message request state, read receipts)
export const conversationParticipants = pgTable(
  "conversation_participants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"), // 'owner' | 'member'
    status: text("status").notNull().default("accepted"), // 'pending' | 'accepted'
    lastReadAt: timestamp("last_read_at", { withTimezone: true }),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    leftAt: timestamp("left_at", { withTimezone: true }), // soft-leave for groups
  },
  (table) => [
    uniqueIndex("conversation_participants_conv_user_idx").on(
      table.conversationId,
      table.userId
    ),
    check(
      "conversation_participants_role_check",
      sql`${table.role} IN ('owner', 'member')`
    ),
    check(
      "conversation_participants_status_check",
      sql`${table.status} IN ('pending', 'accepted')`
    ),
    index("conversation_participants_user_idx").on(table.userId),
  ]
);

// 4. Messages Table
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    sharedPostId: uuid("shared_post_id").references(() => posts.id, {
      onDelete: "cascade",
    }),
    body: text("body"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "messages_content_check",
      sql`(${table.sharedPostId} IS NOT NULL OR (${table.body} IS NOT NULL AND char_length(trim(${table.body})) > 0)) AND (${table.body} IS NULL OR char_length(${table.body}) <= 2000)`
    ),
    index("messages_conversation_created_idx").on(
      table.conversationId,
      table.createdAt
    ),
    index("messages_shared_post_id_idx").on(table.sharedPostId),
  ]
);
