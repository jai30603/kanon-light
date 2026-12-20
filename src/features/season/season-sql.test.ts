import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  insertTitle,
  runSql,
} from "@/features/platform/test-db";
import {
  buildAiringScheduleQuery,
  buildEpisodeStatsQuery,
  buildEpisodeThreadQuery,
  buildSeasonTitlesQuery,
} from "./sql";

let db: PGlite;
beforeEach(async () => {
  db = await createPlatformDb();
});

describe("season hub SQL", () => {
  it("lists one season's publishable anime by popularity with the viewer's status", async () => {
    const viewer = await insertProfile(db, "viewer");
    const a = await insertTitle(db, "a", {
      season: "fall",
      year: 2026,
      popularity: 2,
    });
    await insertTitle(db, "b", { season: "Fall", year: 2026, popularity: 1 });
    await insertTitle(db, "old", { season: "fall", year: 2025 });
    await insertTitle(db, "manga", {
      season: "fall",
      year: 2026,
      type: "manga",
    });
    await insertTitle(db, "hidden", {
      season: "fall",
      year: 2026,
      is_publishable: false,
    });
    await db.query(
      `INSERT INTO library_entries (user_id, title_id, status) VALUES ($1, $2, 'watching')`,
      [viewer, a]
    );

    const rows = await runSql<{ slug: string; viewer_status: string | null }>(
      db,
      buildSeasonTitlesQuery({
        season: "fall",
        year: 2026,
        limit: 50,
        isDevMode: false,
        viewerId: viewer,
      })
    );
    expect(rows.map((r) => [r.slug, r.viewer_status])).toEqual([
      ["b", null],
      ["a", "watching"],
    ]);
  });

  it("schedules only ongoing anime with a slot, by weekday then time", async () => {
    const t1 = await insertTitle(db, "sat", { status: "ongoing" });
    const t2 = await insertTitle(db, "mon", { status: "ongoing" });
    const t3 = await insertTitle(db, "done", { status: "finished" });
    await insertTitle(db, "noslot", { status: "ongoing" });
    await db.query(
      `INSERT INTO title_broadcasts (title_id, day_of_week, time_local) VALUES ($1, 6, '01:00'), ($2, 1, '23:30'), ($3, 2, '10:00')`,
      [t1, t2, t3]
    );
    const rows = await runSql<{ slug: string; day_of_week: number }>(
      db,
      buildAiringScheduleQuery({ isDevMode: false, viewerId: null, limit: 100 })
    );
    expect(rows.map((r) => r.slug)).toEqual(["mon", "sat"]);
  });
});

describe("season show facts", () => {
  const season = buildSeasonTitlesQuery({
    season: "fall",
    year: 2026,
    limit: 50,
    isDevMode: false,
    viewerId: null,
  });

  it("returns genres, and a score only from three verdicts", async () => {
    const t = await insertTitle(db, "rated", { season: "fall", year: 2026 });
    const few = await insertTitle(db, "few", { season: "fall", year: 2026 });
    await db.query(
      `WITH g AS (INSERT INTO genres (slug, name) VALUES ('drama', 'Drama'), ('action', 'Action') RETURNING id)
       INSERT INTO title_genres (title_id, genre_id) SELECT $1, id FROM g`,
      [t]
    );
    await db.query(
      `INSERT INTO titles_verdict_summary (title_id, v5_count, v6_count, total_count)
       VALUES ($1, 2, 2, 4), ($2, 0, 2, 2)`,
      [t, few]
    );
    const rows = await runSql<{
      slug: string;
      genres: string[];
      score: number | null;
    }>(db, season);
    const by = Object.fromEntries(rows.map((r) => [r.slug, r]));
    expect(by.rated.genres).toEqual(["Action", "Drama"]);
    expect(by.rated.score).toBe(9);
    expect(by.few.genres).toEqual([]);
    expect(by.few.score).toBeNull();
  });

  it("leaves out promo clips and puts unranked shows last", async () => {
    const fall = { season: "fall", year: 2026 };
    await insertTitle(db, "unranked", { ...fall, popularity: 0 });
    await insertTitle(db, "ranked", { ...fall, popularity: 900 });
    const pv = await insertTitle(db, "pv", fall);
    await db.query(`UPDATE titles SET format = 'PV' WHERE id = $1`, [pv]);
    const rows = await runSql<{ slug: string; popularity: number | null }>(
      db,
      season
    );
    expect(rows.map((r) => [r.slug, r.popularity])).toEqual([
      ["ranked", 900],
      ["unranked", null],
    ]);
  });
});

describe("episode SQL", () => {
  it("counts check-ins and comments per episode and flags the viewer's own", async () => {
    const viewer = await insertProfile(db, "viewer");
    const other = await insertProfile(db, "other");
    const sus = await insertProfile(db, "sus", { is_suspended: true });
    const t = await insertTitle(db, "show");
    for (const [u, ep] of [
      [viewer, 1],
      [other, 1],
      [sus, 1],
      [other, 2],
    ] as const) {
      await db.query(
        `INSERT INTO episode_checkins (user_id, title_id, episode) VALUES ($1, $2, $3)`,
        [u, t, ep]
      );
    }
    await db.query(
      `INSERT INTO episode_comments (title_id, episode, user_id, body) VALUES ($1, 3, $2, 'wow')`,
      [t, other]
    );

    const rows = await runSql<{
      episode: number;
      checkins: number;
      viewer_checked: boolean;
      comments: number;
    }>(db, buildEpisodeStatsQuery(t, viewer));
    expect(
      rows.map((r) => [r.episode, r.checkins, r.viewer_checked, r.comments])
    ).toEqual([
      [1, 2, true, 0],
      [2, 1, false, 0],
      [3, 0, false, 1],
    ]);
  });

  it("rejects duplicate check-ins at the database", async () => {
    const u = await insertProfile(db, "u");
    const t = await insertTitle(db, "show");
    await db.query(
      `INSERT INTO episode_checkins (user_id, title_id, episode) VALUES ($1, $2, 1)`,
      [u, t]
    );
    await expect(
      db.query(
        `INSERT INTO episode_checkins (user_id, title_id, episode) VALUES ($1, $2, 1)`,
        [u, t]
      )
    ).rejects.toThrow();
  });

  it("threads hide suspended and blocked authors", async () => {
    const viewer = await insertProfile(db, "viewer");
    const ok = await insertProfile(db, "ok");
    const sus = await insertProfile(db, "sus", { is_suspended: true });
    const blocked = await insertProfile(db, "blocked");
    await db.query(
      `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`,
      [viewer, blocked]
    );
    const t = await insertTitle(db, "show");
    for (const u of [ok, sus, blocked]) {
      await db.query(
        `INSERT INTO episode_comments (title_id, episode, user_id, body) VALUES ($1, 4, $2, 'hi')`,
        [t, u]
      );
    }
    const rows = await runSql<{ username: string }>(
      db,
      buildEpisodeThreadQuery(t, 4, viewer, 100)
    );
    expect(rows.map((r) => r.username)).toEqual(["ok"]);
    const guest = await runSql<{ username: string }>(
      db,
      buildEpisodeThreadQuery(t, 4, null, 100)
    );
    expect(guest.map((r) => r.username).sort()).toEqual(["blocked", "ok"]);
  });
});
