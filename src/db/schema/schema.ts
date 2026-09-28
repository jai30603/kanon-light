import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Base schema definitions placeholder for Phase 0
// Future phases will extend this schema.

export const _placeholder = pgTable("_placeholder", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
