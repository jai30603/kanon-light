/**
 * Platform v2 tables (migration 0035_platform_v2.sql).
 * Server-only: RLS enabled with zero policies.
 */
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./schema";
import { titles } from "./catalog";
import { userSuspensions } from "./admin";

// ---------------------------------------------------------------- side tables
export const profileExtras = pgTable("profile_extras", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
  spoilerShield: boolean("spoiler_shield").notNull().default(false),
  isTrustedCritic: boolean("is_trusted_critic").notNull().default(false),
  equippedFrame: text("equipped_frame"),
  equippedBanner: text("equipped_banner"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const titleBroadcasts = pgTable("title_broadcasts", {
  titleId: uuid("title_id")
    .primaryKey()
    .references(() => titles.id, { onDelete: "cascade" }),
  dayOfWeek: smallint("day_of_week").notNull(), // 0 = Sunday .. 6 = Saturday
  timeLocal: text("time_local"), // "HH:MM" in `timezone`
  timezone: text("timezone").notNull().default("Asia/Tokyo"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// ---------------------------------------------------------------- episodes
export const episodeCheckins = pgTable(
  "episode_checkins",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    episode: integer("episode").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    unique("episode_checkins_user_title_episode_unique").on(
      t.userId,
      t.titleId,
      t.episode
    ),
    index("episode_checkins_title_episode_idx").on(t.titleId, t.episode),
  ]
);

export const episodeComments = pgTable(
  "episode_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    episode: integer("episode").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id"),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("episode_comments_thread_idx").on(t.titleId, t.episode, t.createdAt),
  ]
);

// ---------------------------------------------------------------- arena
export const arenaPolls = pgTable("arena_polls", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: uuid("creator_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // 'titles' | 'text'
  question: text("question").notNull(),
  status: text("status").notNull().default("open"), // 'open' | 'removed'
  isFeatured: boolean("is_featured").notNull().default(false),
  voteCount: integer("vote_count").notNull().default(0),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const arenaOptions = pgTable("arena_options", {
  id: uuid("id").defaultRandom().primaryKey(),
  pollId: uuid("poll_id")
    .notNull()
    .references(() => arenaPolls.id, { onDelete: "cascade" }),
  position: smallint("position").notNull(),
  titleId: uuid("title_id").references(() => titles.id, {
    onDelete: "cascade",
  }),
  label: text("label"),
  voteCount: integer("vote_count").notNull().default(0),
});

export const arenaVotes = pgTable(
  "arena_votes",
  {
    pollId: uuid("poll_id")
      .notNull()
      .references(() => arenaPolls.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    optionId: uuid("option_id")
      .notNull()
      .references(() => arenaOptions.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.pollId, t.userId] })]
);

// ---------------------------------------------------------------- vibe
export const vibes = pgTable("vibes", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  titleId: uuid("title_id").references(() => titles.id, {
    onDelete: "set null",
  }),
  mood: text("mood").notNull(),
  note: text("note"),
  areaLabel: text("area_label"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

// ---------------------------------------------------------------- clubs
export const clubs = pgTable("clubs", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  rules: jsonb("rules").$type<string[]>().notNull().default([]),
  topicTitleId: uuid("topic_title_id").references(() => titles.id, {
    onDelete: "set null",
  }),
  ownerId: uuid("owner_id").references(() => profiles.id, {
    onDelete: "set null",
  }),
  memberCount: integer("member_count").notNull().default(0),
  postCount: integer("post_count").notNull().default(0),
  adminHidden: boolean("admin_hidden").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const clubMembers = pgTable(
  "club_members",
  {
    clubId: uuid("club_id")
      .notNull()
      .references(() => clubs.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"), // 'owner' | 'moderator' | 'member'
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.clubId, t.userId] })]
);

export const clubPosts = pgTable("club_posts", {
  id: uuid("id").defaultRandom().primaryKey(),
  clubId: uuid("club_id")
    .notNull()
    .references(() => clubs.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  titleId: uuid("title_id").references(() => titles.id, {
    onDelete: "set null",
  }),
  body: text("body").notNull(),
  isSpoiler: boolean("is_spoiler").notNull().default(false),
  isPinned: boolean("is_pinned").notNull().default(false),
  replyCount: integer("reply_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const clubReplies = pgTable("club_replies", {
  id: uuid("id").defaultRandom().primaryKey(),
  postId: uuid("post_id")
    .notNull()
    .references(() => clubPosts.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// ---------------------------------------------------------------- tier lists
export interface TierDef {
  key: string;
  label: string;
}

export const tierLists = pgTable("tier_lists", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  isPublic: boolean("is_public").notNull().default(true),
  tiers: jsonb("tiers").$type<TierDef[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const tierListItems = pgTable(
  "tier_list_items",
  {
    tierListId: uuid("tier_list_id")
      .notNull()
      .references(() => tierLists.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    tierKey: text("tier_key").notNull(),
    position: integer("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.tierListId, t.titleId] })]
);

// ---------------------------------------------------------------- economy
export const economyLedger = pgTable(
  "economy_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    currency: text("currency").notNull(), // 'exp' | 'coins' | 'aura'
    amount: integer("amount").notNull(),
    reason: text("reason").notNull(),
    refKey: text("ref_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    unique("economy_ledger_dedupe_unique").on(
      t.userId,
      t.currency,
      t.reason,
      t.refKey
    ),
  ]
);

export const economyBalances = pgTable("economy_balances", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  exp: integer("exp").notNull().default(0),
  coins: integer("coins").notNull().default(0),
  aura: integer("aura").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const userInventory = pgTable(
  "user_inventory",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    itemKey: text("item_key").notNull(),
    acquiredAt: timestamp("acquired_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.itemKey] })]
);

// ---------------------------------------------------------------- safety
export const suspensionAppeals = pgTable("suspension_appeals", {
  id: uuid("id").defaultRandom().primaryKey(),
  suspensionId: uuid("suspension_id")
    .notNull()
    .references(() => userSuspensions.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  status: text("status").notNull().default("pending"), // 'pending' | 'upheld' | 'lifted'
  reviewedBy: uuid("reviewed_by").references(() => profiles.id, {
    onDelete: "set null",
  }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const moderationAuditLog = pgTable("moderation_audit_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  adminId: uuid("admin_id").references(() => profiles.id, {
    onDelete: "set null",
  }),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  details: jsonb("details")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
