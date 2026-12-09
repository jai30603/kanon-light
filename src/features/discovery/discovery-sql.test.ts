import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  createPlatformDb,
  insertProfile,
  insertTitle,
  rate,
  follow,
  runSql,
} from "@/features/platform/test-db";
import {
  buildChartQuery,
  buildForYouQuery,
  buildGenreFallbackQuery,
  buildFollowedVerdictsQuery,
  buildCollectionsWithTitleQuery,
  buildContinueQuery,
  buildFreshVerdictsQuery,
  buildFriendsWatchingQuery,
  buildVerdictBreakdownQuery,
} from "./sql";

let db: PGlite;

beforeEach(async () => {
  db = await createPlatformDb();
});

async function users(n: number, prefix = "u"): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < n; i++)
    ids.push(await insertProfile(db, `${prefix}${i}`));
  return ids;
}

describe("buildChartQuery", () => {
  it("ranks by Bayesian score so a few perfect votes do not beat many great ones", async () => {
    const voters = await users(12);
    const few = await insertTitle(db, "few-goated");
    const many = await insertTitle(db, "many-masterpiece");
    await rate(db, voters[0], few, 6);
    await rate(db, voters[1], few, 6);
    for (const v of voters) await rate(db, v, many, 5);

    const rows = await runSql<{ slug: string }>(
      db,
      buildChartQuery({
        window: "all",
        limit: 10,
        isDevMode: false,
        minVotes: 1,
      })
    );
    expect(rows.map((r) => r.slug)).toEqual(["many-masterpiece", "few-goated"]);
  });

  it("applies the minimum votes, the time window, the type filter and the rights gate", async () => {
    const voters = await users(3);
    const fresh = await insertTitle(db, "fresh");
    const old = await insertTitle(db, "old");
    const manga = await insertTitle(db, "manga-one", { type: "manga" });
    const hidden = await insertTitle(db, "hidden", { is_publishable: false });
    for (const v of voters) {
      await rate(db, v, fresh, 5);
      await rate(db, v, old, 6, "2020-01-01T00:00:00Z");
      await rate(db, v, manga, 5);
      await rate(db, v, hidden, 6);
    }
    const week = await runSql<{ slug: string }>(
      db,
      buildChartQuery({
        window: "week",
        limit: 10,
        isDevMode: false,
        minVotes: 3,
      })
    );
    expect(week.map((r) => r.slug).sort()).toEqual(["fresh", "manga-one"]);

    const mangaOnly = await runSql<{ slug: string }>(
      db,
      buildChartQuery({
        window: "all",
        type: "manga",
        limit: 10,
        isDevMode: false,
        minVotes: 3,
      })
    );
    expect(mangaOnly.map((r) => r.slug)).toEqual(["manga-one"]);

    const tooFew = await runSql(
      db,
      buildChartQuery({
        window: "all",
        limit: 10,
        isDevMode: false,
        minVotes: 4,
      })
    );
    expect(tooFew).toEqual([]);
  });

  it("ignores verdicts from suspended members", async () => {
    const [ok] = await users(1);
    const bad = await insertProfile(db, "bad", { is_suspended: true });
    const t = await insertTitle(db, "t1");
    await rate(db, ok, t, 6);
    await rate(db, bad, t, 6);
    const rows = await runSql<{ votes: number }>(
      db,
      buildChartQuery({
        window: "all",
        limit: 10,
        isDevMode: false,
        minVotes: 1,
      })
    );
    expect(rows[0].votes).toBe(1);
  });
});

describe("buildForYouQuery", () => {
  it("recommends what like-minded members loved, never what the viewer already rated or tracks", async () => {
    const viewer = await insertProfile(db, "viewer");
    const twin = await insertProfile(db, "twin");
    const opposite = await insertProfile(db, "opposite");
    const shared = [];
    for (let i = 0; i < 4; i++) shared.push(await insertTitle(db, `s${i}`));
    for (const s of shared) {
      await rate(db, viewer, s, 6);
      await rate(db, twin, s, 6);
      await rate(db, opposite, s, 1);
    }
    const twinPick = await insertTitle(db, "twin-pick");
    const oppPick = await insertTitle(db, "opposite-pick");
    const tracked = await insertTitle(db, "tracked");
    await rate(db, twin, twinPick, 6);
    await rate(db, opposite, oppPick, 6);
    await rate(db, twin, tracked, 6);
    await db.query(
      `INSERT INTO library_entries (user_id, title_id, status) VALUES ($1, $2, 'plan_to')`,
      [viewer, tracked]
    );

    const rows = await runSql<{ slug: string; recommenders: number }>(
      db,
      buildForYouQuery(viewer, { limit: 10, isDevMode: false })
    );
    expect(rows.map((r) => r.slug)).toEqual(["twin-pick"]);
    expect(rows[0].recommenders).toBe(1);
  });

  it("skips private, opted-out, suspended and blocked members", async () => {
    const viewer = await insertProfile(db, "viewer");
    const priv = await insertProfile(db, "priv", { is_private: true });
    const blocked = await insertProfile(db, "blocked");
    const optOut = await insertProfile(db, "optout");
    await db.query(
      `UPDATE profiles SET taste_circle_opt_out = true WHERE id = $1`,
      [optOut]
    );
    await db.query(
      `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`,
      [blocked, viewer]
    );
    const shared = [];
    for (let i = 0; i < 3; i++) shared.push(await insertTitle(db, `s${i}`));
    const pick = await insertTitle(db, "pick");
    for (const u of [viewer, priv, blocked, optOut]) {
      for (const s of shared) await rate(db, u, s, 5);
      if (u !== viewer) await rate(db, u, pick, 6);
    }
    const rows = await runSql(
      db,
      buildForYouQuery(viewer, { limit: 10, isDevMode: false })
    );
    expect(rows).toEqual([]);
  });

  it("genre fallback picks popular titles in the viewer's favourite genres", async () => {
    const viewer = await insertProfile(db, "viewer");
    const g = await db.query<{ id: string }>(
      `INSERT INTO genres (slug, name) VALUES ('mecha', 'Mecha') RETURNING id`
    );
    const genreId = g.rows[0].id;
    const liked = await insertTitle(db, "liked");
    const popular = await insertTitle(db, "popular", { popularity: 1 });
    const niche = await insertTitle(db, "niche", { popularity: 900 });
    const other = await insertTitle(db, "other-genre", { popularity: 1 });
    for (const t of [liked, popular, niche]) {
      await db.query(`INSERT INTO title_genres VALUES ($1, $2)`, [t, genreId]);
    }
    await rate(db, viewer, liked, 5);
    const rows = await runSql<{ slug: string }>(
      db,
      buildGenreFallbackQuery(viewer, {
        limit: 10,
        isDevMode: false,
        excludeIds: [niche],
      })
    );
    expect(rows.map((r) => r.slug)).toEqual(["popular"]);
    expect(other).toBeTruthy();
  });
});

describe("title page social queries", () => {
  it("lists verdicts only from accepted follows, hiding blocked and suspended accounts", async () => {
    const viewer = await insertProfile(db, "viewer");
    const friend = await insertProfile(db, "friend");
    const pending = await insertProfile(db, "pending");
    const sus = await insertProfile(db, "sus", { is_suspended: true });
    const stranger = await insertProfile(db, "stranger");
    const t = await insertTitle(db, "t");
    await follow(db, viewer, friend);
    await follow(db, viewer, pending, "pending");
    await follow(db, viewer, sus);
    for (const u of [friend, pending, sus, stranger]) await rate(db, u, t, 5);

    const rows = await runSql<{ username: string }>(
      db,
      buildFollowedVerdictsQuery(viewer, t, 10)
    );
    expect(rows.map((r) => r.username)).toEqual(["friend"]);

    await db.query(
      `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`,
      [viewer, friend]
    );
    expect(await runSql(db, buildFollowedVerdictsQuery(viewer, t, 10))).toEqual(
      []
    );
  });

  it("lists only public, listed collections from public active owners", async () => {
    const owner = await insertProfile(db, "owner");
    const privOwner = await insertProfile(db, "privowner", {
      is_private: true,
    });
    const t = await insertTitle(db, "t");
    const mk = async (user: string, name: string, extra = "") => {
      const c = await db.query<{ id: string }>(
        `INSERT INTO collections (user_id, name ${extra ? ", " + extra.split("=")[0] : ""})
         VALUES ($1, $2 ${extra ? ", " + extra.split("=")[1] : ""}) RETURNING id`,
        [user, name]
      );
      await db.query(
        `INSERT INTO collection_items (collection_id, title_id) VALUES ($1, $2)`,
        [c.rows[0].id, t]
      );
    };
    await mk(owner, "Visible");
    await mk(owner, "Unlisted", "directory_unlisted=true");
    await mk(owner, "Private", "is_public=false");
    await mk(privOwner, "From private owner");
    const rows = await runSql<{ name: string; item_count: number }>(
      db,
      buildCollectionsWithTitleQuery(t, 10, null)
    );
    expect(rows.map((r) => r.name)).toEqual(["Visible"]);
    expect(rows[0].item_count).toBe(1);
  });
});

describe("home and profile rows", () => {
  it("continue watching lists the viewer's in-progress titles, newest first", async () => {
    const viewer = await insertProfile(db, "viewer");
    const a = await insertTitle(db, "a");
    const b = await insertTitle(db, "b");
    const done = await insertTitle(db, "done");
    await db.query(
      `INSERT INTO library_entries (user_id, title_id, status, progress, updated_at) VALUES
       ($1, $2, 'watching', 3, now() - interval '2 days'),
       ($1, $3, 'watching', 7, now()),
       ($1, $4, 'completed', 12, now())`,
      [viewer, a, b, done]
    );
    const rows = await runSql<{ slug: string; progress: number }>(
      db,
      buildContinueQuery(viewer, { limit: 10, isDevMode: false })
    );
    expect(rows.map((r) => r.slug)).toEqual(["b", "a"]);
    expect(rows[0].progress).toBe(7);
  });

  it("fresh verdicts and friends watching come only from accepted follows", async () => {
    const viewer = await insertProfile(db, "viewer");
    const f1 = await insertProfile(db, "f1");
    const f2 = await insertProfile(db, "f2");
    const stranger = await insertProfile(db, "stranger");
    await follow(db, viewer, f1);
    await follow(db, viewer, f2);
    const t = await insertTitle(db, "t");
    const t2 = await insertTitle(db, "t2");
    await rate(db, f1, t, 6);
    await rate(db, stranger, t2, 6);
    await rate(db, f2, t2, 4, "2019-01-01T00:00:00Z");
    for (const u of [f1, f2]) {
      await db.query(
        `INSERT INTO library_entries (user_id, title_id, status) VALUES ($1, $2, 'watching')`,
        [u, t]
      );
    }
    await db.query(
      `INSERT INTO library_entries (user_id, title_id, status) VALUES ($1, $2, 'watching')`,
      [f1, t2]
    );

    const fresh = await runSql<{ username: string; slug: string }>(
      db,
      buildFreshVerdictsQuery(viewer, { limit: 10, isDevMode: false })
    );
    expect(fresh.map((r) => `${r.username}:${r.slug}`)).toEqual(["f1:t"]);

    const watching = await runSql<{ slug: string; friends: number }>(
      db,
      buildFriendsWatchingQuery(viewer, { limit: 10, isDevMode: false })
    );
    expect(watching.map((r) => [r.slug, r.friends])).toEqual([
      ["t", 2],
      ["t2", 1],
    ]);
  });

  it("verdict breakdown counts publishable ratings per tier", async () => {
    const u = await insertProfile(db, "u");
    const t1 = await insertTitle(db, "t1");
    const t2 = await insertTitle(db, "t2");
    const t3 = await insertTitle(db, "t3", { is_publishable: false });
    await rate(db, u, t1, 6);
    await rate(db, u, t2, 6);
    await rate(db, u, t3, 1);
    const rows = await runSql<{ verdict: number; n: number }>(
      db,
      buildVerdictBreakdownQuery(u, false)
    );
    expect(rows.map((r) => [Number(r.verdict), r.n])).toEqual([[6, 2]]);
  });
});
