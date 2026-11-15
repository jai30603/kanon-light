import {
  check,
  index,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql, relations } from "drizzle-orm";
import { profiles } from "./schema";

export const userBadges = pgTable(
  "user_badges",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    badgeKey: text("badge_key").notNull(),
    earnedAt: timestamp("earned_at", { withTimezone: true }).notNull(),
    awardedAt: timestamp("awarded_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    ruleVersion: smallint("rule_version").default(1).notNull(),
    featuredPosition: smallint("featured_position"),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.badgeKey] }),
    check(
      "user_badges_featured_position_check",
      sql`${table.featuredPosition} BETWEEN 1 AND 3`
    ),
    uniqueIndex("user_badges_featured_idx")
      .on(table.userId, table.featuredPosition)
      .where(sql`${table.featuredPosition} IS NOT NULL`),
    index("user_badges_user_earned_idx").on(
      table.userId,
      table.earnedAt.desc()
    ),
  ]
);

export const userBadgesRelations = relations(userBadges, ({ one }) => ({
  user: one(profiles, {
    fields: [userBadges.userId],
    references: [profiles.id],
  }),
}));

export type UserBadge = typeof userBadges.$inferSelect;
export type NewUserBadge = typeof userBadges.$inferInsert;
