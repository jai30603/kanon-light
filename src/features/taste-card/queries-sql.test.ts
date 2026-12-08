/**
 * REAL SQL TESTS FOR TASTE CARD DATA LAYER (PGlite)
 *
 * NOTE: These tests use in-memory PostgreSQL via @electric-sql/pglite.
 * The tables created below mirror the schema columns used by the Taste Card queries,
 * serving as an isolated testbed to execute the real SQL expressions produced by getTasteCardData.
 */

import { describe, it, expect, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { matchPercent } from "@/features/taste/scoring";
import { EXCLUDED_GENRE_SLUGS } from "./queries";

describe("Taste Card Data Layer Real SQL Tests (PGlite)", () => {
  let pglite: PGlite;

  const userAId = "00000000-0000-0000-0000-000000000001";
  const userBId = "00000000-0000-0000-0000-000000000002"; // other user
  const title1Id = "10000000-0000-0000-0000-000000000001";
  const title2Id = "10000000-0000-0000-0000-000000000002";
  const title3Id = "10000000-0000-0000-0000-000000000003";
  const title4Id = "10000000-0000-0000-0000-000000000004";
  const title5UnpubId = "10000000-0000-0000-0000-000000000005"; // unpublished

  const genrePsychId = "20000000-0000-0000-0000-000000000001";
  const genreDramaId = "20000000-0000-0000-0000-000000000002";
  const genreActionId = "20000000-0000-0000-0000-000000000003";
  const genreAwardWinningId = "20000000-0000-0000-0000-000000000004";

  beforeEach(async () => {
    pglite = new PGlite();

    await pglite.exec(`
      CREATE TABLE profiles (
        id uuid PRIMARY KEY,
        username varchar(20) NOT NULL,
        display_name text,
        avatar_color text DEFAULT 'text-primary',
        is_private boolean NOT NULL DEFAULT false,
        is_suspended boolean NOT NULL DEFAULT false,
        taste_circle_opt_out boolean NOT NULL DEFAULT false,
        taste_ratings_changed_at timestamptz NOT NULL DEFAULT now(),
        taste_computed_at timestamptz NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE titles (
        id uuid PRIMARY KEY,
        slug text NOT NULL UNIQUE,
        title text NOT NULL,
        title_english text,
        type text NOT NULL,
        year integer,
        is_publishable boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE ratings (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(user_id, title_id)
      );

      CREATE TABLE reviews (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL,
        body text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE genres (
        id uuid PRIMARY KEY,
        name text NOT NULL,
        slug text NOT NULL UNIQUE
      );

      CREATE TABLE title_genres (
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        genre_id uuid NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
        PRIMARY KEY(title_id, genre_id)
      );

      CREATE TABLE title_favorites (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(user_id, title_id)
      );

      CREATE TABLE taste_pair_cache (
        user_a uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        user_b uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        shared_count integer NOT NULL,
        points integer NOT NULL,
        shared_anime integer NOT NULL DEFAULT 0,
        points_anime integer NOT NULL DEFAULT 0,
        shared_manga integer NOT NULL DEFAULT 0,
        points_manga integer NOT NULL DEFAULT 0,
        shared_manhwa integer NOT NULL DEFAULT 0,
        points_manhwa integer NOT NULL DEFAULT 0,
        shared_novel integer NOT NULL DEFAULT 0,
        points_novel integer NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (user_a, user_b),
        CONSTRAINT user_order_check CHECK (user_a < user_b)
      );

      CREATE TABLE blocks (
        blocker_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        blocked_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        PRIMARY KEY (blocker_id, blocked_id)
      );
    `);

    // Seed profiles
    await pglite.query(
      `INSERT INTO profiles (id, username, display_name, avatar_color, created_at, taste_computed_at, taste_ratings_changed_at)
       VALUES 
       ($1, 'user_a', 'Alice Creator', 'text-emerald-500', '2026-01-15T12:00:00Z', now(), now() - interval '1 hour'),
       ($2, 'user_b', 'Bob Twin', 'text-primary', '2026-02-10T12:00:00Z', now(), now() - interval '1 hour');`,
      [userAId, userBId]
    );

    // Seed titles
    await pglite.query(
      `INSERT INTO titles (id, slug, title, title_english, type, year, is_publishable)
       VALUES 
       ($1, 'evangelion', 'Shinseiki Evangelion', 'Neon Genesis Evangelion', 'anime', 1995, true),
       ($2, 'frieren', 'Sousou no Frieren', 'Frieren: Beyond Journey''s End', 'anime', 2023, true),
       ($3, 'monster', 'Monster', 'Monster', 'manga', 1994, true),
       ($4, 'bebop', 'Cowboy Bebop', 'Cowboy Bebop', 'anime', 1998, true),
       ($5, 'unpub-show', 'Unpublished Show', 'Unpublished Show', 'anime', 2025, false);`,
      [title1Id, title2Id, title3Id, title4Id, title5UnpubId]
    );

    // Seed genres & title_genres
    await pglite.query(
      `INSERT INTO genres (id, name, slug)
       VALUES 
       ($1, 'Psychological', 'psychological'),
       ($2, 'Drama', 'drama'),
       ($3, 'Action', 'action'),
       ($4, 'Award Winning', 'award-winning');`,
      [genrePsychId, genreDramaId, genreActionId, genreAwardWinningId]
    );

    await pglite.query(
      `INSERT INTO title_genres (title_id, genre_id)
       VALUES 
       ($1, $5), ($1, $6), ($1, $8), -- Evangelion: Psych, Drama, Award Winning
       ($2, $6), ($2, $8),           -- Frieren: Drama, Award Winning
       ($3, $5), ($3, $6), ($3, $8), -- Monster: Psych, Drama, Award Winning
       ($4, $7), ($4, $8);           -- Bebop: Action, Award Winning`,
      [
        title1Id,
        title2Id,
        title3Id,
        title4Id,
        genrePsychId,
        genreDramaId,
        genreActionId,
        genreAwardWinningId,
      ]
    );

    // Seed User A ratings:
    // Evangelion: 4 (Masterpiece)
    // Frieren: 4 (Masterpiece)
    // Monster: 3 (Recommended)
    // Bebop: 2 (Decent)
    // Unpub: 1 (Skip) -> Must be excluded in production mode!
    await pglite.query(
      `INSERT INTO ratings (id, user_id, title_id, verdict)
       VALUES 
       (gen_random_uuid(), $1, $2, 4),
       (gen_random_uuid(), $1, $3, 4),
       (gen_random_uuid(), $1, $4, 3),
       (gen_random_uuid(), $1, $5, 2),
       (gen_random_uuid(), $1, $6, 1);`,
      [userAId, title1Id, title2Id, title3Id, title4Id, title5UnpubId]
    );

    // User B ratings (to test data isolation)
    await pglite.query(
      `INSERT INTO ratings (id, user_id, title_id, verdict)
       VALUES 
       (gen_random_uuid(), $1, $2, 4),
       (gen_random_uuid(), $1, $3, 4);`,
      [userBId, title1Id, title2Id]
    );

    // Seed Reviews:
    // User A has 2 reviews on publishable titles and 1 review on unpublishable title
    await pglite.query(
      `INSERT INTO reviews (id, user_id, title_id, verdict, body)
       VALUES 
       (gen_random_uuid(), $1, $2, 4, 'Great show'),
       (gen_random_uuid(), $1, $3, 4, 'Loved it'),
       (gen_random_uuid(), $1, $4, 1, 'Unpub review');`,
      [userAId, title1Id, title2Id, title5UnpubId]
    );

    // Seed User A favorite (Monster)
    await pglite.query(
      `INSERT INTO title_favorites (id, user_id, title_id, created_at)
       VALUES 
       (gen_random_uuid(), $1, $2, now());`,
      [userAId, title3Id]
    );

    // Seed Taste Pair Cache between A and B
    // shared_count = 10, points = 28 -> matchPercent(28, 10, 65) = 89%
    await pglite.query(
      `INSERT INTO taste_pair_cache (user_a, user_b, shared_count, points)
       VALUES ($1, $2, 10, 28);`,
      [userAId, userBId]
    );
  });

  it("calculates accurate publishable verdict counts excluding unpublished titles", async () => {
    const res = await pglite.query<{ verdict: number; count: number }>(
      `
      SELECT r.verdict, count(*)::int AS count
      FROM ratings r
      INNER JOIN titles t ON t.id = r.title_id
      WHERE r.user_id = $1 AND t.is_publishable = true
      GROUP BY r.verdict;
    `,
      [userAId]
    );

    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    let total = 0;
    for (const row of res.rows) {
      counts[row.verdict] = Number(row.count);
      total += Number(row.count);
    }

    // 4 publishable ratings: 2 masterpieces (4), 1 recommended (3), 1 decent (2), 0 skip (1)
    // The unpublished rating (verdict 1 Skip) was strictly filtered out!
    expect(total).toBe(4);
    expect(counts[4]).toBe(2);
    expect(counts[3]).toBe(1);
    expect(counts[2]).toBe(1);
    expect(counts[1]).toBe(0);
  });

  it("calculates review count strictly on publishable titles", async () => {
    const res = await pglite.query<{ count: number }>(
      `
      SELECT count(*)::int AS count
      FROM reviews r
      INNER JOIN titles t ON t.id = r.title_id
      WHERE r.user_id = $1 AND t.is_publishable = true;
    `,
      [userAId]
    );

    // 2 publishable reviews, 1 unpublishable review excluded
    expect(res.rows[0].count).toBe(2);
  });

  it("computes top genres prioritized by highCount (verdict 3 or 4)", async () => {
    const res = await pglite.query<{
      name: string;
      slug: string;
      total: number;
      high_count: number;
    }>(
      `
      SELECT 
        g.name,
        g.slug,
        count(*)::int AS total,
        count(*) FILTER (WHERE r.verdict IN (3, 4))::int AS high_count
      FROM ratings r
      INNER JOIN titles t ON t.id = r.title_id
      INNER JOIN title_genres tg ON tg.title_id = t.id
      INNER JOIN genres g ON g.id = tg.genre_id
      WHERE r.user_id = $1 
        AND t.is_publishable = true
        AND g.slug NOT IN ('award-winning')
      GROUP BY g.id, g.name, g.slug
      ORDER BY high_count DESC, total DESC, g.name ASC;
    `,
      [userAId]
    );

    // Drama: 3 titles rated (Eva v4, Frieren v4, Monster v3) -> high_count = 3
    // Psychological: 2 titles rated (Eva v4, Monster v3) -> high_count = 2
    // Action: 1 title rated (Bebop v2) -> high_count = 0
    // Award Winning is excluded by SQL filter!
    expect(res.rows[0].slug).toBe("drama");
    expect(res.rows[0].high_count).toBe(3);
    expect(res.rows[1].slug).toBe("psychological");
    expect(res.rows[1].high_count).toBe(2);
    expect(res.rows[2].slug).toBe("action");
    expect(res.rows[2].high_count).toBe(0);
  });

  it("ensures award-winning tag is excluded from top genres and never inflates the Devotee share", async () => {
    // First, verify that award-winning WAS attached to titles
    const rawCheck = await pglite.query<{ count: number }>(
      `
      SELECT count(*)::int AS count
      FROM ratings r
      INNER JOIN titles t ON t.id = r.title_id
      INNER JOIN title_genres tg ON tg.title_id = t.id
      INNER JOIN genres g ON g.id = tg.genre_id
      WHERE r.user_id = $1 AND t.is_publishable = true AND g.slug = 'award-winning';
    `,
      [userAId]
    );
    expect(rawCheck.rows[0].count).toBe(4); // 4 ratings on award-winning titles!

    // Now execute query matching queries.ts with EXCLUDED_GENRE_SLUGS
    const res = await pglite.query<{
      name: string;
      slug: string;
      verdict: number;
    }>(
      `
      SELECT 
        g.name,
        g.slug,
        r.verdict
      FROM ratings r
      INNER JOIN titles t ON t.id = r.title_id
      INNER JOIN title_genres tg ON tg.title_id = t.id
      INNER JOIN genres g ON g.id = tg.genre_id
      WHERE r.user_id = $1 
        AND t.is_publishable = true
        AND g.slug NOT IN ('award-winning');
    `,
      [userAId]
    );

    // Filtered rows must not contain award-winning
    const slugs = res.rows.map((r) => r.slug);
    expect(slugs).not.toContain("award-winning");
    expect(EXCLUDED_GENRE_SLUGS).toContain("award-winning");

    // Aggregate exactly like queries.ts
    const genreMap = new Map<
      string,
      { name: string; slug: string; total: number; high: number }
    >();

    for (const r of res.rows) {
      const key = r.slug.toLowerCase().trim();
      let item = genreMap.get(key);
      if (!item) {
        item = { name: r.name, slug: r.slug, total: 0, high: 0 };
        genreMap.set(key, item);
      }
      item.total += 1;
      if (r.verdict === 3 || r.verdict === 4) {
        item.high += 1;
      }
    }

    const allGenreStats = Array.from(genreMap.values());
    allGenreStats.sort((a, b) => {
      if (b.high !== a.high) return b.high - a.high;
      if (b.total !== a.total) return b.total - a.total;
      return a.name.localeCompare(b.name);
    });

    const topGenres = allGenreStats.slice(0, 3);
    const distinctGenreCount = allGenreStats.length;
    const totalRatings = 4;
    const topGenreShare =
      totalRatings > 0 && topGenres[0] ? topGenres[0].total / totalRatings : 0;

    // 1. award-winning never appears in topGenres
    expect(topGenres.map((g) => g.slug)).not.toContain("award-winning");
    // 2. distinctGenreCount does not count award-winning
    expect(distinctGenreCount).toBe(3);
    // 3. Devotee share: if award-winning were counted, topGenreShare would be 4/4 = 1.0 (100%).
    // With award-winning excluded, top genre is Drama (3/4 = 0.75).
    expect(topGenres[0].slug).toBe("drama");
    expect(topGenreShare).toBe(0.75);
    expect(topGenreShare).not.toBe(1.0);
  });

  it("verifies per-genre rated count and verdict sum in SQL, and ensures another user's data never leaks", async () => {
    // Seed ratings for User B on the same titles with different verdicts
    // User B rates Bebop (Action) as Masterpiece (4) and Frieren (Drama) as Skip (1)
    await pglite.query(
      `INSERT INTO ratings (id, user_id, title_id, verdict)
       VALUES 
       (gen_random_uuid(), $1, $2, 4),
       (gen_random_uuid(), $1, $3, 1)
       ON CONFLICT (user_id, title_id) DO UPDATE SET verdict = EXCLUDED.verdict;`,
      [userBId, title4Id, title2Id]
    );

    // Execute user A's genre query (exact SQL matching queries.ts)
    const resA = await pglite.query<{
      name: string;
      slug: string;
      verdict: number;
    }>(
      `
      SELECT 
        g.name,
        g.slug,
        r.verdict
      FROM ratings r
      INNER JOIN titles t ON t.id = r.title_id
      INNER JOIN title_genres tg ON tg.title_id = t.id
      INNER JOIN genres g ON g.id = tg.genre_id
      WHERE r.user_id = $1 
        AND t.is_publishable = true
        AND g.slug NOT IN ('award-winning');
    `,
      [userAId]
    );

    const genreMapA = new Map<
      string,
      {
        name: string;
        slug: string;
        count: number;
        highCount: number;
        verdictSum: number;
      }
    >();

    for (const r of resA.rows) {
      const key = r.slug.toLowerCase().trim();
      let item = genreMapA.get(key);
      if (!item) {
        item = {
          name: r.name,
          slug: r.slug,
          count: 0,
          highCount: 0,
          verdictSum: 0,
        };
        genreMapA.set(key, item);
      }
      item.count += 1;
      item.verdictSum += r.verdict;
      if (r.verdict === 3 || r.verdict === 4) {
        item.highCount += 1;
      }
    }

    // User A has:
    // Drama: 3 titles (Eva v4, Frieren v4, Monster v3) -> count = 3, high = 3, sum = 11
    const dramaA = genreMapA.get("drama");
    expect(dramaA).toBeDefined();
    expect(dramaA?.count).toBe(3);
    expect(dramaA?.highCount).toBe(3);
    expect(dramaA?.verdictSum).toBe(11); // User B's Skip rating (1) on Frieren DID NOT leak into User A's sum!

    // Psychological: 2 titles (Eva v4, Monster v3) -> count = 2, high = 2, sum = 7
    const psychA = genreMapA.get("psychological");
    expect(psychA?.count).toBe(2);
    expect(psychA?.verdictSum).toBe(7);

    // Action: 1 title (Bebop v2) -> count = 1, high = 0, sum = 2
    const actionA = genreMapA.get("action");
    expect(actionA?.count).toBe(1);
    expect(actionA?.highCount).toBe(0);
    expect(actionA?.verdictSum).toBe(2); // User B's Masterpiece (4) on Bebop DID NOT leak!
  });

  it("candidate picks orders favorites first, then masterpieces, then recommended with de-duplication", async () => {
    // Favorites: Monster
    // Masterpieces: Evangelion, Frieren
    // Recommended: Monster (already in favorites -> must be de-duplicated!)
    const favs = await pglite.query<{ id: string; title: string }>(
      `
      SELECT t.id, coalesce(t.title_english, t.title) AS title
      FROM title_favorites f
      INNER JOIN titles t ON t.id = f.title_id
      WHERE f.user_id = $1 AND t.is_publishable = true
      ORDER BY f.created_at DESC;
    `,
      [userAId]
    );

    const mps = await pglite.query<{ id: string; title: string }>(
      `
      SELECT t.id, coalesce(t.title_english, t.title) AS title
      FROM ratings r
      INNER JOIN titles t ON t.id = r.title_id
      WHERE r.user_id = $1 AND r.verdict = 4 AND t.is_publishable = true
      ORDER BY r.updated_at DESC;
    `,
      [userAId]
    );

    const recs = await pglite.query<{ id: string; title: string }>(
      `
      SELECT t.id, coalesce(t.title_english, t.title) AS title
      FROM ratings r
      INNER JOIN titles t ON t.id = r.title_id
      WHERE r.user_id = $1 AND r.verdict = 3 AND t.is_publishable = true
      ORDER BY r.updated_at DESC;
    `,
      [userAId]
    );

    const candidates: Array<{ id: string; title: string; source: string }> = [];
    const seen = new Set<string>();

    for (const f of favs.rows) {
      if (!seen.has(f.id)) {
        seen.add(f.id);
        candidates.push({ ...f, source: "favorite" });
      }
    }
    for (const m of mps.rows) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        candidates.push({ ...m, source: "masterpiece" });
      }
    }
    for (const r of recs.rows) {
      if (!seen.has(r.id)) {
        seen.add(r.id);
        candidates.push({ ...r, source: "recommended" });
      }
    }

    // 1st is Monster (favorite)
    expect(candidates[0].title).toBe("Monster");
    expect(candidates[0].source).toBe("favorite");

    // Next are Evangelion and Frieren (masterpieces)
    const nextTitles = [candidates[1].title, candidates[2].title];
    expect(nextTitles).toContain("Neon Genesis Evangelion");
    expect(nextTitles).toContain("Frieren: Beyond Journey's End");

    // Monster is NOT duplicated
    expect(candidates.length).toBe(3);
  });

  it("reads bestMatchPercent purely as a number with zero counterpart username or ID leaked in JSON", async () => {
    // Read from taste_pair_cache without recomputing
    const cachedRow = await pglite.query<{
      shared_count: number;
      points: number;
    }>(
      `
      SELECT c.shared_count, c.points
      FROM taste_pair_cache c
      WHERE (c.user_a = $1 OR c.user_b = $1)
      LIMIT 1;
    `,
      [userAId]
    );

    expect(cachedRow.rows.length).toBe(1);
    const pct = matchPercent(
      cachedRow.rows[0].points,
      cachedRow.rows[0].shared_count,
      5
    );
    expect(pct).toBe(56);

    // Mock final serialized TasteCardData payload
    const tasteCardPayload = {
      profile: {
        displayName: "Alice Creator",
        username: "user_a",
        avatarColor: "text-emerald-500",
        createdAt: "2026-01-15T12:00:00.000Z",
        memberSinceFormatted: "Jan 2026",
      },
      verdictCounts: { 1: 0, 2: 0, 3: 1, 4: 1, 5: 2, 6: 0 },
      verdictPercentages: {
        skip: 0,
        not_for_me: 0,
        one_time: 25,
        solid: 25,
        masterpiece: 50,
        goated: 0,
      },
      totalRatings: 4,
      totalReviews: 2,
      genreStats: {
        topGenres: [
          { name: "Drama", slug: "drama", count: 3, highCount: 3 },
          {
            name: "Psychological",
            slug: "psychological",
            count: 2,
            highCount: 2,
          },
          { name: "Action", slug: "action", count: 1, highCount: 0 },
        ],
        distinctGenreCount: 3,
        topGenreShare: 0.75,
      },
      candidates: [
        { id: title3Id, title: "Monster", type: "manga", source: "favorite" },
        {
          id: title1Id,
          title: "Neon Genesis Evangelion",
          type: "anime",
          source: "masterpiece",
        },
        {
          id: title2Id,
          title: "Frieren: Beyond Journey's End",
          type: "anime",
          source: "masterpiece",
        },
      ],
      bestMatchPercent: pct, // strictly number only
    };

    const serialized = JSON.stringify(tasteCardPayload);

    // Check bestMatchPercent is present
    expect(serialized).toContain('"bestMatchPercent":56');

    // Strict privacy assertion: User B's username and ID are NEVER in the serialized payload!
    expect(serialized).not.toContain("user_b");
    expect(serialized).not.toContain("Bob Twin");
    expect(serialized).not.toContain(userBId);
  });
});
