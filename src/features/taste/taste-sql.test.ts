/**
 * REAL SQL SMOKE TESTS FOR TASTE CIRCLE
 *
 * NOTE: These tests use in-memory PostgreSQL via @electric-sql/pglite.
 * The tables created below (profiles, titles, ratings, blocks, taste_pair_cache)
 * are minimal HAND-MADE MIRRORS of the schema columns used by the Taste Circle queries,
 * serving as an isolated testbed to execute the real SQL expressions produced by
 * buildTasteRecomputeQuery and buildTasteReadQuery.
 */

import { describe, it, expect, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import { buildTasteEligibilityCondition } from "./eligibility";
import { buildTasteRecomputeQuery, buildTasteReadQuery } from "./queries";

const pgDialect = new PgDialect();

describe("Taste Circle Real SQL Smoke Tests (PGlite)", () => {
  let pglite: PGlite;

  beforeEach(async () => {
    pglite = new PGlite();

    // 1. Create minimal hand-made mirror tables using exec() for multi-statement DDL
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
        taste_computed_at timestamptz NULL
      );

      CREATE TABLE titles (
        id uuid PRIMARY KEY,
        slug text NOT NULL,
        type text NOT NULL,
        is_publishable boolean NOT NULL DEFAULT true
      );

      CREATE TABLE ratings (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL
      );

      CREATE TABLE blocks (
        blocker_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        blocked_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        PRIMARY KEY (blocker_id, blocked_id)
      );
    `);

    // 2. Execute hand-built mirror tables and triggers for migration 0030 parts in PGlite:
    // Trigger function, trigger on ratings, and taste_pair_cache table with ON DELETE CASCADE and CHECK (user_a < user_b).
    // Note: REVOKE ... FROM anon, authenticated is stripped because those Supabase auth roles do not exist in standard PostgreSQL.
    await pglite.exec(`
      CREATE OR REPLACE FUNCTION handle_taste_ratings_change()
      RETURNS trigger
      LANGUAGE plpgsql
      AS $$
      DECLARE
        v_user_id uuid;
      BEGIN
        IF (TG_OP = 'DELETE') THEN
          v_user_id := OLD.user_id;
        ELSE
          v_user_id := NEW.user_id;
        END IF;

        UPDATE profiles
        SET taste_ratings_changed_at = now()
        WHERE id = v_user_id;

        RETURN NULL;
      END;
      $$;

      CREATE TRIGGER taste_ratings_change_trigger
        AFTER INSERT OR UPDATE OF verdict OR DELETE ON ratings
        FOR EACH ROW
        EXECUTE FUNCTION handle_taste_ratings_change();

      CREATE TABLE taste_pair_cache (
        user_a uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        user_b uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        shared_count integer NOT NULL DEFAULT 0,
        points integer NOT NULL DEFAULT 0,
        shared_anime integer NOT NULL DEFAULT 0,
        points_anime integer NOT NULL DEFAULT 0,
        shared_manga integer NOT NULL DEFAULT 0,
        points_manga integer NOT NULL DEFAULT 0,
        shared_manhwa integer NOT NULL DEFAULT 0,
        points_manhwa integer NOT NULL DEFAULT 0,
        shared_novel integer NOT NULL DEFAULT 0,
        points_novel integer NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT taste_pair_cache_user_order_check CHECK (user_a < user_b),
        CONSTRAINT taste_pair_cache_pkey PRIMARY KEY (user_a, user_b)
      );

      ALTER TABLE taste_pair_cache ENABLE ROW LEVEL SECURITY;
    `);
  });

  it("identical verdicts, mirrored verdicts, and 4 shared (no row) against 5 shared (pair row)", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const userIdentical = "00000000-0000-0000-0000-000000000002";
    const userMirrored = "00000000-0000-0000-0000-000000000003";
    const userFourShared = "00000000-0000-0000-0000-000000000004";

    // Insert profiles
    for (const [id, username] of [
      [viewerId, "viewer"],
      [userIdentical, "identical"],
      [userMirrored, "mirrored"],
      [userFourShared, "four_shared"],
    ]) {
      await pglite.query(
        "INSERT INTO profiles (id, username) VALUES ($1, $2)",
        [id, username]
      );
    }

    // Insert 5 titles (anime)
    const titleIds = [
      "10000000-0000-0000-0000-000000000001",
      "10000000-0000-0000-0000-000000000002",
      "10000000-0000-0000-0000-000000000003",
      "10000000-0000-0000-0000-000000000004",
      "10000000-0000-0000-0000-000000000005",
    ];
    for (let i = 0; i < 5; i++) {
      await pglite.query(
        "INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, 'anime', true)",
        [titleIds[i], `title-${i + 1}`]
      );
    }

    // Viewer rates all 5 as Masterpiece (4)
    for (let i = 0; i < 5; i++) {
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 4)",
        [viewerId, titleIds[i]]
      );
    }

    // userIdentical rates all 5 as Masterpiece (4) -> points = 5 * 3 = 15
    for (let i = 0; i < 5; i++) {
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 4)",
        [userIdentical, titleIds[i]]
      );
    }

    // userMirrored rates all 5 as Skip (1) -> points = 5 * (3 - 3) = 0
    for (let i = 0; i < 5; i++) {
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 1)",
        [userMirrored, titleIds[i]]
      );
    }

    // userFourShared rates only first 4 titles -> 4 shared (< 5 minShared)
    for (let i = 0; i < 4; i++) {
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 4)",
        [userFourShared, titleIds[i]]
      );
    }

    // Execute real recompute query with minShared = 5
    const recomputeQuery = buildTasteRecomputeQuery(viewerId, false, 5);
    const { sql: recomputeSql, params: recomputeParams } =
      pgDialect.sqlToQuery(recomputeQuery);
    await pglite.query(recomputeSql, recomputeParams);

    // Verify taste_pair_cache rows
    const pairsRes = await pglite.query<{
      user_a: string;
      user_b: string;
      shared_count: number;
      points: number;
    }>(
      "SELECT user_a, user_b, shared_count, points FROM taste_pair_cache ORDER BY user_b"
    );

    expect(pairsRes.rows).toHaveLength(2);

    // Identical: 5 shared, 15 points (100%)
    expect(pairsRes.rows[0]).toEqual({
      user_a: viewerId,
      user_b: userIdentical,
      shared_count: 5,
      points: 15,
    });

    // Mirrored: 5 shared, 0 points (0%)
    expect(pairsRes.rows[1]).toEqual({
      user_a: viewerId,
      user_b: userMirrored,
      shared_count: 5,
      points: 0,
    });

    // userFourShared must have NO row in taste_pair_cache
    const fourSharedCheck = await pglite.query(
      "SELECT 1 FROM taste_pair_cache WHERE user_b = $1",
      [userFourShared]
    );
    expect(fourSharedCheck.rows).toHaveLength(0);
  });

  it("removing the only shared rating deletes the stale pair row", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const otherId = "00000000-0000-0000-0000-000000000002";

    await pglite.query(
      "INSERT INTO profiles (id, username) VALUES ($1, 'v'), ($2, 'o')",
      [viewerId, otherId]
    );

    // Create 5 titles
    const titleIds = [
      "20000000-0000-0000-0000-000000000001",
      "20000000-0000-0000-0000-000000000002",
      "20000000-0000-0000-0000-000000000003",
      "20000000-0000-0000-0000-000000000004",
      "20000000-0000-0000-0000-000000000005",
    ];
    for (let i = 0; i < 5; i++) {
      await pglite.query(
        "INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, 'anime', true)",
        [titleIds[i], `title-${i}`]
      );
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 3)",
        [viewerId, titleIds[i]]
      );
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 3)",
        [otherId, titleIds[i]]
      );
    }

    // Initial recompute: 5 shared titles, pair row created
    const query1 = buildTasteRecomputeQuery(viewerId, false, 5);
    const { sql: sql1, params: params1 } = pgDialect.sqlToQuery(query1);
    await pglite.query(sql1, params1);

    const check1 = await pglite.query(
      "SELECT * FROM taste_pair_cache WHERE user_a = $1 AND user_b = $2",
      [viewerId, otherId]
    );
    expect(check1.rows).toHaveLength(1);

    // Other user deletes one rating -> now only 4 shared
    await pglite.query(
      "DELETE FROM ratings WHERE user_id = $1 AND title_id = $2",
      [otherId, titleIds[4]]
    );

    // Recompute: stale row must disappear
    const query2 = buildTasteRecomputeQuery(viewerId, false, 5);
    const { sql: sql2, params: params2 } = pgDialect.sqlToQuery(query2);
    await pglite.query(sql2, params2);

    const check2 = await pglite.query(
      "SELECT * FROM taste_pair_cache WHERE user_a = $1 AND user_b = $2",
      [viewerId, otherId]
    );
    expect(check2.rows).toHaveLength(0);
  });

  it("user_a < user_b holds when viewer has smaller ID and larger ID, and both read the same row", async () => {
    const userSmall = "00000000-0000-0000-0000-000000000001";
    const userLarge = "ffffffff-ffff-ffff-ffff-ffffffffffff";

    await pglite.query(
      "INSERT INTO profiles (id, username) VALUES ($1, 'small'), ($2, 'large')",
      [userSmall, userLarge]
    );

    const titleIds = [
      "30000000-0000-0000-0000-000000000001",
      "30000000-0000-0000-0000-000000000002",
      "30000000-0000-0000-0000-000000000003",
      "30000000-0000-0000-0000-000000000004",
      "30000000-0000-0000-0000-000000000005",
    ];
    for (let i = 0; i < 5; i++) {
      await pglite.query(
        "INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, 'anime', true)",
        [titleIds[i], `title-${i}`]
      );
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 4)",
        [userSmall, titleIds[i]]
      );
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 4)",
        [userLarge, titleIds[i]]
      );
    }

    // Recompute initiated by userLarge (viewer has larger ID)
    const recomputeLarge = buildTasteRecomputeQuery(userLarge, false, 5);
    const { sql: sqlL, params: paramsL } = pgDialect.sqlToQuery(recomputeLarge);
    await pglite.query(sqlL, paramsL);

    // Verify row ordering constraint: user_a MUST be userSmall, user_b MUST be userLarge
    const cachedRow = await pglite.query<{
      user_a: string;
      user_b: string;
      shared_count: number;
    }>("SELECT user_a, user_b, shared_count FROM taste_pair_cache");
    expect(cachedRow.rows).toHaveLength(1);
    expect(cachedRow.rows[0].user_a).toBe(userSmall);
    expect(cachedRow.rows[0].user_b).toBe(userLarge);

    // Read by userLarge: candidate must be userSmall
    const readQueryLarge = buildTasteReadQuery(
      userLarge,
      buildTasteEligibilityCondition({ viewerId: userLarge })
    );
    const { sql: rSqlL, params: rParamsL } =
      pgDialect.sqlToQuery(readQueryLarge);
    const readResLarge = await pglite.query<{ candidate_id: string }>(
      rSqlL,
      rParamsL
    );
    expect(readResLarge.rows).toHaveLength(1);
    expect(readResLarge.rows[0].candidate_id).toBe(userSmall);

    // Read by userSmall: candidate must be userLarge
    const readQuerySmall = buildTasteReadQuery(
      userSmall,
      buildTasteEligibilityCondition({ viewerId: userSmall })
    );
    const { sql: rSqlS, params: rParamsS } =
      pgDialect.sqlToQuery(readQuerySmall);
    const readResSmall = await pglite.query<{ candidate_id: string }>(
      rSqlS,
      rParamsS
    );
    expect(readResSmall.rows).toHaveLength(1);
    expect(readResSmall.rows[0].candidate_id).toBe(userLarge);
  });

  it("block in either direction, private, suspended and opted-out accounts are hidden at READ time without clearing cache", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000000";
    const candidateBlockedByViewer = "00000000-0000-0000-0000-000000000001";
    const candidateBlocksViewer = "00000000-0000-0000-0000-000000000002";
    const candidatePrivate = "00000000-0000-0000-0000-000000000003";
    const candidateSuspended = "00000000-0000-0000-0000-000000000004";
    const candidateOptedOut = "00000000-0000-0000-0000-000000000005";
    const candidateEligible = "00000000-0000-0000-0000-000000000006";

    const allUsers = [
      [viewerId, "viewer"],
      [candidateBlockedByViewer, "blocked_by_viewer"],
      [candidateBlocksViewer, "blocks_viewer"],
      [candidatePrivate, "private_user"],
      [candidateSuspended, "suspended_user"],
      [candidateOptedOut, "opted_out_user"],
      [candidateEligible, "eligible_user"],
    ];

    for (const [id, uname] of allUsers) {
      await pglite.query(
        "INSERT INTO profiles (id, username) VALUES ($1, $2)",
        [id, uname]
      );
    }

    // Create 5 shared titles
    const titleIds = [
      "40000000-0000-0000-0000-000000000001",
      "40000000-0000-0000-0000-000000000002",
      "40000000-0000-0000-0000-000000000003",
      "40000000-0000-0000-0000-000000000004",
      "40000000-0000-0000-0000-000000000005",
    ];
    for (let i = 0; i < 5; i++) {
      await pglite.query(
        "INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, 'anime', true)",
        [titleIds[i], `t-${i}`]
      );
      // All users rate the titles identically
      for (const [uid] of allUsers) {
        await pglite.query(
          "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 4)",
          [uid, titleIds[i]]
        );
      }
    }

    // Populate the pair cache for viewer
    const recomputeQuery = buildTasteRecomputeQuery(viewerId, false, 5);
    const { sql: recSql, params: recParams } =
      pgDialect.sqlToQuery(recomputeQuery);
    await pglite.query(recSql, recParams);

    // Verify all 6 pairs exist in cache
    const cachedCount = await pglite.query<{ count: number }>(
      "SELECT count(*)::int as count FROM taste_pair_cache"
    );
    expect(cachedCount.rows[0].count).toBe(6);

    // Now apply restrictions in database WITHOUT clearing or recomputing the pair cache
    // 1. Viewer blocks candidate 1
    await pglite.query(
      "INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)",
      [viewerId, candidateBlockedByViewer]
    );
    // 2. Candidate 2 blocks viewer
    await pglite.query(
      "INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)",
      [candidateBlocksViewer, viewerId]
    );
    // 3. Candidate 3 is private
    await pglite.query("UPDATE profiles SET is_private = true WHERE id = $1", [
      candidatePrivate,
    ]);
    // 4. Candidate 4 is suspended
    await pglite.query(
      "UPDATE profiles SET is_suspended = true WHERE id = $1",
      [candidateSuspended]
    );
    // 5. Candidate 5 is opted out
    await pglite.query(
      "UPDATE profiles SET taste_circle_opt_out = true WHERE id = $1",
      [candidateOptedOut]
    );

    // Read cache with real dynamic eligibility condition
    const eligibility = buildTasteEligibilityCondition({ viewerId });
    const readQuery = buildTasteReadQuery(viewerId, eligibility);
    const { sql: rSql, params: rParams } = pgDialect.sqlToQuery(readQuery);

    const readRes = await pglite.query<{ candidate_id: string }>(rSql, rParams);

    // STRICT INVARIANT: Only candidateEligible is returned!
    expect(readRes.rows).toHaveLength(1);
    expect(readRes.rows[0].candidate_id).toBe(candidateEligible);
  });

  it("calculates per-type counts and points accurately across media types", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const otherId = "00000000-0000-0000-0000-000000000002";

    await pglite.query(
      "INSERT INTO profiles (id, username) VALUES ($1, 'v'), ($2, 'o')",
      [viewerId, otherId]
    );

    // 2 anime, 2 manga, 1 manhwa
    const titles = [
      {
        id: "50000000-0000-0000-0000-000000000001",
        type: "anime",
        vA: 4,
        vB: 4,
      }, // 3 pts
      {
        id: "50000000-0000-0000-0000-000000000002",
        type: "anime",
        vA: 3,
        vB: 2,
      }, // 2 pts (anime: 2 shared, 5 pts)
      {
        id: "50000000-0000-0000-0000-000000000003",
        type: "manga",
        vA: 4,
        vB: 3,
      }, // 2 pts
      {
        id: "50000000-0000-0000-0000-000000000004",
        type: "manga",
        vA: 2,
        vB: 2,
      }, // 3 pts (manga: 2 shared, 5 pts)
      {
        id: "50000000-0000-0000-0000-000000000005",
        type: "manhwa",
        vA: 4,
        vB: 4,
      }, // 3 pts (manhwa: 1 shared, 3 pts)
    ];

    for (const t of titles) {
      await pglite.query(
        "INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, $3, true)",
        [t.id, t.id, t.type]
      );
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, $3)",
        [viewerId, t.id, t.vA]
      );
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, $3)",
        [otherId, t.id, t.vB]
      );
    }

    const recomputeQuery = buildTasteRecomputeQuery(viewerId, false, 5);
    const { sql: recSql, params: recParams } =
      pgDialect.sqlToQuery(recomputeQuery);
    await pglite.query(recSql, recParams);

    const rowRes = await pglite.query<{
      shared_count: number;
      points: number;
      shared_anime: number;
      points_anime: number;
      shared_manga: number;
      points_manga: number;
      shared_manhwa: number;
      points_manhwa: number;
      shared_novel: number;
      points_novel: number;
    }>("SELECT * FROM taste_pair_cache");

    expect(rowRes.rows[0].shared_count).toBe(5);
    expect(rowRes.rows[0].points).toBe(13); // 5 + 5 + 3 = 13
    expect(rowRes.rows[0].shared_anime).toBe(2);
    expect(rowRes.rows[0].points_anime).toBe(5);
    expect(rowRes.rows[0].shared_manga).toBe(2);
    expect(rowRes.rows[0].points_manga).toBe(5);
    expect(rowRes.rows[0].shared_manhwa).toBe(1);
    expect(rowRes.rows[0].points_manhwa).toBe(3);
    expect(rowRes.rows[0].shared_novel).toBe(0);
    expect(rowRes.rows[0].points_novel).toBe(0);
  });

  it("enforces publishable filter with dev override on and off", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const otherId = "00000000-0000-0000-0000-000000000002";

    await pglite.query(
      "INSERT INTO profiles (id, username) VALUES ($1, 'v'), ($2, 'o')",
      [viewerId, otherId]
    );

    // 4 publishable titles, 1 unpublishable title
    const titles = [
      { id: "60000000-0000-0000-0000-000000000001", pub: true },
      { id: "60000000-0000-0000-0000-000000000002", pub: true },
      { id: "60000000-0000-0000-0000-000000000003", pub: true },
      { id: "60000000-0000-0000-0000-000000000004", pub: true },
      { id: "60000000-0000-0000-0000-000000000005", pub: false }, // unpublishable
    ];

    for (const t of titles) {
      await pglite.query(
        "INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, 'anime', $3)",
        [t.id, t.id, t.pub]
      );
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 4)",
        [viewerId, t.id]
      );
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 4)",
        [otherId, t.id]
      );
    }

    // 1. Production mode: showDevUnpublished = false. Only 4 publishable titles -> < 5 minShared.
    const queryProd = buildTasteRecomputeQuery(viewerId, false, 5);
    const { sql: sqlP, params: paramsP } = pgDialect.sqlToQuery(queryProd);
    await pglite.query(sqlP, paramsP);

    const prodRes = await pglite.query("SELECT * FROM taste_pair_cache");
    expect(prodRes.rows).toHaveLength(0); // below minShared, no row cached

    // 2. Dev mode: showDevUnpublished = true. All 5 titles count -> >= 5 minShared.
    const queryDev = buildTasteRecomputeQuery(viewerId, true, 5);
    const { sql: sqlD, params: paramsD } = pgDialect.sqlToQuery(queryDev);
    await pglite.query(sqlD, paramsD);

    const devRes = await pglite.query<{ shared_count: number }>(
      "SELECT * FROM taste_pair_cache"
    );
    expect(devRes.rows).toHaveLength(1);
    expect(devRes.rows[0].shared_count).toBe(5);
  });

  it("deleting a profile that has ratings triggers no error and cascades pair rows", async () => {
    const viewerId = "00000000-0000-0000-0000-000000000001";
    const candidateId = "00000000-0000-0000-0000-000000000002";

    await pglite.query(
      "INSERT INTO profiles (id, username) VALUES ($1, 'v'), ($2, 'c')",
      [viewerId, candidateId]
    );

    // 5 titles
    for (let i = 0; i < 5; i++) {
      const tid = `70000000-0000-0000-0000-00000000000${i + 1}`;
      await pglite.query(
        "INSERT INTO titles (id, slug, type, is_publishable) VALUES ($1, $2, 'anime', true)",
        [tid, `t-${i}`]
      );
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 4)",
        [viewerId, tid]
      );
      await pglite.query(
        "INSERT INTO ratings (id, user_id, title_id, verdict) VALUES (gen_random_uuid(), $1, $2, 4)",
        [candidateId, tid]
      );
    }

    // Populate pair cache
    const recompute = buildTasteRecomputeQuery(viewerId, false, 5);
    const { sql: recSql, params: recParams } = pgDialect.sqlToQuery(recompute);
    await pglite.query(recSql, recParams);

    const checkBefore = await pglite.query("SELECT * FROM taste_pair_cache");
    expect(checkBefore.rows).toHaveLength(1);

    // Delete candidate profile:
    // This cascades deletion to ratings, which fires the handle_taste_ratings_change trigger.
    // The trigger safely updates 0 rows on profiles without raising any constraint or null error.
    // The taste_pair_cache row referencing candidateId cascades and is deleted.
    await pglite.query("DELETE FROM profiles WHERE id = $1", [candidateId]);

    const checkAfter = await pglite.query("SELECT * FROM taste_pair_cache");
    expect(checkAfter.rows).toHaveLength(0);
  });

  it("enforces taste_pair_cache user_order_check constraint in PGlite", async () => {
    const userA = "00000000-0000-0000-0000-000000000001";
    const userB = "00000000-0000-0000-0000-000000000002";

    await pglite.query(
      "INSERT INTO profiles (id, username) VALUES ($1, 'a'), ($2, 'b')",
      [userA, userB]
    );

    // Inverted insert (user_a > user_b) MUST fail with CHECK constraint violation
    await expect(
      pglite.query(
        "INSERT INTO taste_pair_cache (user_a, user_b, shared_count, points) VALUES ($1, $2, 5, 15)",
        [userB, userA]
      )
    ).rejects.toThrow(/taste_pair_cache_user_order_check/);
  });
});
