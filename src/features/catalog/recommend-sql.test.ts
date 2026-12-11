import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import { buildRecommendationsQuery } from "./recommend-sql";

let db: PGlite;
const ids: Record<string, string> = {};

async function genre(slug: string): Promise<string> {
  const r = await db.query<{ id: string }>(
    "INSERT INTO genres (slug, name) VALUES ($1, $1) RETURNING id",
    [slug]
  );
  return r.rows[0].id;
}

async function tag(titleId: string, genreIds: string[]) {
  for (const g of genreIds) {
    await db.query("INSERT INTO title_genres VALUES ($1, $2)", [titleId, g]);
  }
}

async function verdicts(titleId: string, counts: number[]) {
  const total = counts.reduce((a, b) => a + b, 0);
  await db.query(
    `INSERT INTO titles_verdict_summary VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [titleId, ...counts, total]
  );
}

beforeAll(async () => {
  db = await createPlatformDb();
  const [action, drama, horror, comedy] = await Promise.all(
    ["action", "drama", "horror", "comedy"].map(genre)
  );
  ids.me = await insertTitle(db, "me");
  ids.three = await insertTitle(db, "three");
  ids.twoGood = await insertTitle(db, "two-good");
  ids.twoBad = await insertTitle(db, "two-bad");
  ids.upcoming = await insertTitle(db, "upcoming", { status: "upcoming" });
  ids.manga = await insertTitle(db, "manga", { type: "manga" });
  ids.hidden = await insertTitle(db, "hidden", { is_publishable: false });
  ids.sequel = await insertTitle(db, "sequel");
  ids.none = await insertTitle(db, "none");
  await tag(ids.me, [action, drama, horror]);
  await tag(ids.three, [action, drama, horror]);
  await tag(ids.twoGood, [action, drama]);
  await tag(ids.twoBad, [action, horror]);
  await tag(ids.upcoming, [action, drama, horror]);
  await tag(ids.manga, [action, drama, horror]);
  await tag(ids.hidden, [action, drama, horror]);
  await tag(ids.sequel, [action, drama, horror]);
  await tag(ids.none, [comedy]);
  // v1..v6 counts: two-good leans GOAT, two-bad leans Skip.
  await verdicts(ids.twoGood, [0, 0, 0, 0, 1, 4]);
  await verdicts(ids.twoBad, [4, 1, 0, 0, 0, 0]);
});

describe("buildRecommendationsQuery", () => {
  it("ranks by shared genres, then score, and leaves out the wrong titles", async () => {
    const rows = await runSql<{
      title_id: string;
      shared: number;
      score: number | null;
    }>(
      db,
      buildRecommendationsQuery({
        titleId: ids.me,
        limit: 10,
        isDevMode: false,
        excludeIds: [ids.sequel],
      })
    );
    expect(rows.map((r) => r.title_id)).toEqual([
      ids.three,
      ids.twoGood,
      ids.twoBad,
    ]);
    expect(rows[0].shared).toBe(3);
    expect(rows[0].score).toBeNull();
    expect(rows[1].score).toBe(9.6);
    expect(rows[2].score).toBe(0.4);
  });

  it("returns nothing for a title without genres", async () => {
    const lonely = await insertTitle(db, "lonely");
    const rows = await runSql(
      db,
      buildRecommendationsQuery({ titleId: lonely, limit: 5, isDevMode: false })
    );
    expect(rows).toEqual([]);
  });
});
