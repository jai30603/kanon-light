import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { profiles } from "./schema";

export const tastePairCache = pgTable(
  "taste_pair_cache",
  {
    userA: uuid("user_a")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    userB: uuid("user_b")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    sharedCount: integer("shared_count").notNull().default(0),
    points: integer("points").notNull().default(0),
    sharedAnime: integer("shared_anime").notNull().default(0),
    pointsAnime: integer("points_anime").notNull().default(0),
    sharedManga: integer("shared_manga").notNull().default(0),
    pointsManga: integer("points_manga").notNull().default(0),
    sharedManhwa: integer("shared_manhwa").notNull().default(0),
    pointsManhwa: integer("points_manhwa").notNull().default(0),
    sharedNovel: integer("shared_novel").notNull().default(0),
    pointsNovel: integer("points_novel").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userA, table.userB] }),
    check(
      "taste_pair_cache_user_order_check",
      sql`${table.userA} < ${table.userB}`
    ),
    index("taste_pair_cache_user_b_idx").on(table.userB),
  ]
);

export type TastePairCache = typeof tastePairCache.$inferSelect;
export type NewTastePairCache = typeof tastePairCache.$inferInsert;
