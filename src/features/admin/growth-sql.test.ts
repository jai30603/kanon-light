import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  insertTitle,
  rate,
  runSql,
} from "@/features/platform/test-db";
import {
  buildGrowthQuery,
  parseSignupSeries,
  type GrowthRow,
} from "./growth-sql";

let db: PGlite;
beforeEach(async () => {
  db = await createPlatformDb();
});

describe("admin growth stats", () => {
  it("counts members, active members and weekly content without suspended members", async () => {
    const a = await insertProfile(db, "alpha");
    const b = await insertProfile(db, "bravo");
    const old = await insertProfile(db, "oldie");
    const banned = await insertProfile(db, "banned", { is_suspended: true });
    await db.query(
      `UPDATE profiles SET created_at = now() - interval '40 days' WHERE id = $1`,
      [old]
    );
    const t = await insertTitle(db, "growth-title");
    await rate(db, a, t, 5);
    await rate(db, banned, t, 1);
    await db.query(`INSERT INTO posts (user_id) VALUES ($1)`, [b]);

    const [row] = await runSql<GrowthRow>(db, buildGrowthQuery());
    expect(Number(row.members_total)).toBe(4);
    expect(Number(row.members_7d)).toBe(3);
    expect(Number(row.members_30d)).toBe(3);
    expect(Number(row.active_7d)).toBe(2);
    expect(Number(row.ratings_7d)).toBe(2);
    expect(Number(row.posts_7d)).toBe(1);

    const series = parseSignupSeries(row.signups_by_day);
    expect(series).toHaveLength(14);
    expect(series[13].n).toBe(3);
    expect(series.reduce((s, d) => s + d.n, 0)).toBe(3);
  });
});
