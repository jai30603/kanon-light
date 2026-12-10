import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import {
  buildAnnouncedIdsQuery,
  buildMostInterestedIdsQuery,
  buildRecordTitleViewQuery,
  buildTrendingIdsQuery,
  PROMO_FORMATS,
} from "./views-sql";

const MIGRATION_0037 = fs.readFileSync(
  path.join(process.cwd(), "drizzle/0037_title_views.sql"),
  "utf-8"
);

let db: PGlite;

beforeEach(async () => {
  db = await createPlatformDb();
  // Supabase's client roles, which the migration revokes access from.
  await db.exec(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
    END $$;
    -- Real titles column the shared mirror table leaves out.
    ALTER TABLE titles ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
    CREATE TABLE external_ids (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      provider text NOT NULL,
      external_id text NOT NULL,
      domain text NOT NULL DEFAULT 'screen'
    );
    CREATE TABLE IF NOT EXISTS title_favorites (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `);
  await db.exec(MIGRATION_0037);
});

async function view(titleId: string, isDevMode = false) {
  return runSql<{ views: number }>(
    db,
    buildRecordTitleViewQuery({ titleId, isDevMode })
  );
}

async function viewsOn(titleId: string, daysAgo: number, views: number) {
  await db.query(
    `INSERT INTO title_views_daily (title_id, day, views)
     VALUES ($1, (now() AT TIME ZONE 'utc')::date - $2::int, $3)`,
    [titleId, daysAgo, views]
  );
}

describe("migration 0037", () => {
  it("turns stored rank 0 into unranked and is safe to re-run", async () => {
    const zero = await insertTitle(db, "zero-rank", { popularity: 0 });
    const ranked = await insertTitle(db, "ranked", { popularity: 7 });
    await db.exec(MIGRATION_0037);
    const r = await db.query<{ id: string; rank: number | null }>(
      `SELECT id, source_popularity_rank AS rank FROM titles WHERE id IN ($1, $2)`,
      [zero, ranked]
    );
    const byId = Object.fromEntries(r.rows.map((x) => [x.id, x.rank]));
    expect(byId[zero]).toBeNull();
    expect(byId[ranked]).toBe(7);
  });
});

describe("buildRecordTitleViewQuery", () => {
  it("adds one view per call to today's row", async () => {
    const t = await insertTitle(db, "viewed");
    expect((await view(t))[0].views).toBe(1);
    expect((await view(t))[0].views).toBe(2);
    const rows = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM title_views_daily WHERE title_id = $1`,
      [t]
    );
    expect(rows.rows[0].n).toBe(1);
  });

  it("writes nothing for unpublishable or unknown titles outside dev mode", async () => {
    const hidden = await insertTitle(db, "hidden", { is_publishable: false });
    expect(await view(hidden)).toEqual([]);
    expect(await view("00000000-0000-0000-0000-000000000000")).toEqual([]);
    expect((await view(hidden, true))[0].views).toBe(1);
  });
});

describe("buildTrendingIdsQuery", () => {
  it("ranks by views in the last 7 days and ignores older views", async () => {
    const hot = await insertTitle(db, "hot", { popularity: 50 });
    const old = await insertTitle(db, "old-hit", { popularity: 1 });
    const warm = await insertTitle(db, "warm", { popularity: 20 });
    await viewsOn(hot, 0, 5);
    await viewsOn(hot, 6, 4);
    await viewsOn(warm, 1, 3);
    await viewsOn(old, 7, 100);

    const rows = await runSql<{ title_id: string; views: number }>(
      db,
      buildTrendingIdsQuery({ limit: 10, isDevMode: false })
    );
    expect(rows.map((r) => r.title_id)).toEqual([hot, warm]);
    expect(rows[0].views).toBe(9);
  });

  it("breaks ties by popularity, treats rank 0 as unranked, and filters", async () => {
    const unranked = await insertTitle(db, "unranked", { popularity: 0 });
    const ranked = await insertTitle(db, "ranked-tie", { popularity: 3 });
    const manga = await insertTitle(db, "a-manga", { type: "manga" });
    const hidden = await insertTitle(db, "hidden-hit", {
      is_publishable: false,
    });
    for (const t of [unranked, ranked, manga, hidden]) await viewsOn(t, 0, 2);

    const anime = await runSql<{ title_id: string }>(
      db,
      buildTrendingIdsQuery({ types: ["anime"], limit: 10, isDevMode: false })
    );
    expect(anime.map((r) => r.title_id)).toEqual([ranked, unranked]);
  });

  it("weights favourites and ratings above views and ignores suspended members", async () => {
    const a = await insertProfile(db, "ta");
    const banned = await insertProfile(db, "tbanned", { is_suspended: true });
    const viewed = await insertTitle(db, "only-viewed", { popularity: 1 });
    const faved = await insertTitle(db, "faved", { popularity: 50 });
    const rated = await insertTitle(db, "rated", { popularity: 60 });
    const oldFav = await insertTitle(db, "old-fav", { popularity: 2 });
    const bannedFav = await insertTitle(db, "banned-fav", { popularity: 3 });
    await viewsOn(viewed, 0, 4);
    await db.query(
      `INSERT INTO title_favorites (title_id, user_id) VALUES ($1, $2)`,
      [faved, a]
    );
    await db.query(
      `INSERT INTO ratings (user_id, title_id, verdict) VALUES ($1, $2, 5)`,
      [a, rated]
    );
    await db.query(
      `INSERT INTO title_favorites (title_id, user_id, created_at) VALUES ($1, $2, now() - interval '9 days')`,
      [oldFav, a]
    );
    await db.query(
      `INSERT INTO title_favorites (title_id, user_id) VALUES ($1, $2)`,
      [bannedFav, banned]
    );

    const rows = await runSql<{
      title_id: string;
      views: number;
      favorites: number;
      ratings: number;
      score: number;
    }>(db, buildTrendingIdsQuery({ limit: 10, isDevMode: false }));
    expect(rows.map((r) => [r.title_id, r.score])).toEqual([
      [faved, 5],
      [viewed, 4],
      [rated, 3],
    ]);
  });

  it("leaves out music videos, PVs and CMs but keeps titles with no format", async () => {
    const show = await insertTitle(db, "a-show", { popularity: 1 });
    const noFormat = await insertTitle(db, "no-format", { popularity: 2 });
    const music = await insertTitle(db, "a-music-video", { popularity: 3 });
    const pv = await insertTitle(db, "a-pv", { popularity: 4 });
    await db.query(
      `UPDATE titles SET format = CASE slug
         WHEN 'a-show' THEN 'TV' WHEN 'a-music-video' THEN 'Music'
         WHEN 'a-pv' THEN 'PV' ELSE NULL END`
    );
    for (const t of [show, noFormat, music, pv]) await viewsOn(t, 0, 1);

    const rows = await runSql<{ title_id: string }>(
      db,
      buildTrendingIdsQuery({
        excludeFormats: PROMO_FORMATS,
        limit: 10,
        isDevMode: false,
      })
    );
    expect(rows.map((r) => r.title_id)).toEqual([show, noFormat]);
  });
});

describe("buildAnnouncedIdsQuery", () => {
  it("puts the newest source entry first and titles without one last", async () => {
    const older = await insertTitle(db, "older-announce", {
      status: "upcoming",
    });
    const newer = await insertTitle(db, "newer-announce", {
      status: "upcoming",
    });
    const noId = await insertTitle(db, "no-source-id", { status: "upcoming" });
    await insertTitle(db, "already-out", { status: "ongoing" });
    await db.query(
      `INSERT INTO external_ids (title_id, provider, external_id) VALUES
       ($1, 'tenrai', '900'), ($2, 'tenrai', '61000'), ($3, 'tenrai', 'abc')`,
      [older, newer, noId]
    );

    const rows = await runSql<{ title_id: string }>(
      db,
      buildAnnouncedIdsQuery({
        statuses: ["upcoming"],
        limit: 10,
        isDevMode: false,
      })
    );
    expect(rows.map((r) => r.title_id)).toEqual([newer, older, noId]);
  });
});

describe("buildMostInterestedIdsQuery", () => {
  async function planTo(
    user: string,
    title: string,
    daysAgo = 0,
    status = "plan_to"
  ) {
    await db.query(
      `INSERT INTO library_entries (user_id, title_id, status, updated_at)
       VALUES ($1, $2, $3, now() - make_interval(days => $4::int))`,
      [user, title, status, daysAgo]
    );
  }

  it("ranks titles by members who added them to Plan to this week", async () => {
    const a = await insertProfile(db, "ia");
    const b = await insertProfile(db, "ib");
    const c = await insertProfile(db, "ic");
    const banned = await insertProfile(db, "banned", { is_suspended: true });
    const hot = await insertTitle(db, "hot-pick", { popularity: 40 });
    const mild = await insertTitle(db, "mild-pick", { popularity: 5 });
    const stale = await insertTitle(db, "stale-pick");
    const watching = await insertTitle(db, "already-watching");
    const hidden = await insertTitle(db, "hidden-pick", {
      is_publishable: false,
    });

    await planTo(a, hot);
    await planTo(b, hot);
    await planTo(c, mild);
    await planTo(banned, mild);
    await planTo(banned, stale);
    await planTo(a, stale, 9);
    await planTo(b, watching, 0, "watching");
    await planTo(a, hidden);

    const rows = await runSql<{ title_id: string; interested: number }>(
      db,
      buildMostInterestedIdsQuery({ limit: 10, isDevMode: false })
    );
    expect(rows).toEqual([
      { title_id: hot, interested: 2 },
      { title_id: mild, interested: 1 },
    ]);
  });
});
