import {
  boolean,
  check,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { profiles } from "./schema";

// 1. Groups Table
export const groups = pgTable(
  "groups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(), // max 60 chars
    description: text("description"), // max 300 chars
    isPublic: boolean("is_public").notNull().default(true),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    memberCount: integer("member_count").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "groups_name_len_check",
      sql`char_length(${table.name}) >= 1 AND char_length(${table.name}) <= 60`
    ),
    check(
      "groups_description_len_check",
      sql`${table.description} IS NULL OR char_length(${table.description}) <= 300`
    ),
    check("groups_member_count_check", sql`${table.memberCount} >= 0`),
  ]
);

// 2. Group Members Table
export const groupMembers = pgTable(
  "group_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"), // 'owner' | 'member'
    status: text("status").notNull().default("accepted"), // 'pending' | 'accepted'
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("group_members_group_user_unique_idx").on(
      table.groupId,
      table.userId
    ),
    check(
      "group_members_role_check",
      sql`${table.role} IN ('owner', 'member')`
    ),
    check(
      "group_members_status_check",
      sql`${table.status} IN ('pending', 'accepted')`
    ),
  ]
);

export type Group = typeof groups.$inferSelect;
export type NewGroup = typeof groups.$inferInsert;
export type GroupMember = typeof groupMembers.$inferSelect;
export type NewGroupMember = typeof groupMembers.$inferInsert;
