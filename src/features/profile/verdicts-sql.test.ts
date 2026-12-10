import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  insertTitle,
  rate,
  runSql,
} from "@/features/platform/test-db";
import { buildProfileVerdictsQuery } from "./verdicts-sql";

let db: PGlite;
beforeEach(async () => {
  db = await createPlatformDb();
});

describe("profile Verdicts tab SQL", () => {
  it("lists every rated publishable title newest first and flags reviews", async () => {
    const u = await insertProfile(db, "u");
    const other = await insertProfile(db, "other");
    const a = await insertTitle(db, "a");
    const b = await insertTitle(db, "b");
    const hidden = await insertTitle(db, "hidden", { is_publishable: false });
    await rate(db, u, a, 6, "2026-05-01T00:00:00Z");
    await rate(db, u, b, 2, "2026-05-03T00:00:00Z");
    await rate(db, u, hidden, 4, "2026-05-04T00:00:00Z");
    await rate(db, other, a, 1, "2026-05-05T00:00:00Z");
    await db.query(
      `INSERT INTO reviews (user_id, title_id, body) VALUES ($1, $2, 'great')`,
      [u, a]
    );

    const rows = await runSql<{
      slug: string;
      verdict: number;
      has_review: boolean;
    }>(db, buildProfileVerdictsQuery({ userId: u, isDevMode: false }));
    expect(rows.map((r) => [r.slug, r.verdict, r.has_review])).toEqual([
      ["b", 2, false],
      ["a", 6, true],
    ]);
  });

  it("shows unpublishable titles only in dev mode and respects the limit", async () => {
    const u = await insertProfile(db, "u");
    await rate(db, u, await insertTitle(db, "x", { is_publishable: false }), 3);
    await rate(db, u, await insertTitle(db, "y"), 3);
    expect(
      await runSql(
        db,
        buildProfileVerdictsQuery({ userId: u, isDevMode: true })
      )
    ).toHaveLength(2);
    expect(
      await runSql(
        db,
        buildProfileVerdictsQuery({ userId: u, isDevMode: true, limit: 1 })
      )
    ).toHaveLength(1);
  });
});
