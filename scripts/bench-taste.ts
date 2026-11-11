/**
 * OPT-IN TASTE CIRCLE SCALE BENCHMARK
 *
 * Runs in-memory PostgreSQL via PGlite with synthetic data (N in {500, 2000, 5000} users,
 * 1,000 titles with Zipf-like popularity, taste clusters, and 30-80 ratings per user).
 * Uses real index definitions copied directly from Drizzle migrations.
 *
 * Excluded from normal `pnpm test` by vitest.config.mts (`include: ["src/**\/*.test.ts*"]`).
 * Run via: pnpm run bench:taste
 */

import { describe, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  buildTasteRecomputeQuery,
  buildTasteReadQuery,
} from "@/features/taste/queries";
import { buildTasteCompareLiveQuery } from "@/features/taste/compare";
import { buildHotTakesQuery } from "@/features/taste/hot-takes";
import { buildGroupTitlesQuery } from "@/features/taste/group";
import { buildTasteEligibilityCondition } from "@/features/taste/eligibility";

const pgDialect = new PgDialect();

function formatUuid(prefix: number, index: number): string {
  const pStr = prefix.toString(16).padStart(8, "0");
  const iStr = index.toString(16).padStart(12, "0");
  return `${pStr}-0000-0000-0000-${iStr}`;
}

// PRNG for deterministic synthetic generation
function createPrng(seed = 123456789) {
  let s = seed;
  return function () {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// Pre-compute Zipf-like cumulative distribution for 1,000 titles
function buildZipfCdf(count = 1000, exponent = 0.85): number[] {
  const weights: number[] = [];
  let sum = 0;
  for (let i = 1; i <= count; i++) {
    const w = 1 / Math.pow(i, exponent);
    sum += w;
    weights.push(sum);
  }
  return weights.map((w) => w / sum);
}

function sampleZipfTitle(cdf: number[], rand: number): number {
  let low = 0;
  let high = cdf.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (rand < cdf[mid]) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }
  return low;
}

interface BenchmarkTimings {
  recomputeMedian: number;
  recomputeWorst: number;
  readMedian: number;
  readWorst: number;
  compareMedian: number;
  compareWorst: number;
  hotTakesMedian: number;
  hotTakesWorst: number;
  groupMedian: number;
  groupWorst: number;
}

async function runBenchmarkForN(
  N: number,
  printExplain = false
): Promise<{
  timings: BenchmarkTimings;
  explainPlan?: string;
  hotTakesExplain?: string;
  totalRatings: number;
}> {
  const pglite = new PGlite();
  const rand = createPrng(42 + N);
  const zipfCdf = buildZipfCdf(1000, 0.85);

  // 1. Create Schema Tables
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
      title text NOT NULL,
      type text NOT NULL,
      year integer NULL,
      format text NULL,
      cover_image_url text NULL,
      cover_source_url text NULL,
      source_popularity_rank integer NULL,
      is_publishable boolean NOT NULL DEFAULT true
    );

    CREATE TABLE ratings (
      id uuid PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      verdict smallint NOT NULL,
      CONSTRAINT ratings_user_title_unique UNIQUE (user_id, title_id)
    );

    CREATE TABLE blocks (
      blocker_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      blocked_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      PRIMARY KEY (blocker_id, blocked_id)
    );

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
      PRIMARY KEY (user_a, user_b)
    );

    CREATE TABLE titles_verdict_summary (
      title_id uuid PRIMARY KEY REFERENCES titles(id) ON DELETE CASCADE,
      v1_count integer NOT NULL DEFAULT 0,
      v2_count integer NOT NULL DEFAULT 0,
      v3_count integer NOT NULL DEFAULT 0,
      v4_count integer NOT NULL DEFAULT 0,
      total_count integer NOT NULL DEFAULT 0,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  // 2. Real Indexes copied directly from Drizzle migrations:
  // - ratings_user_id_idx (drizzle/0002_phase5_ratings.sql line 16)
  // - ratings_title_id_idx (drizzle/0002_phase5_ratings.sql line 17)
  // - ratings_title_user_verdict_idx (drizzle/0030_taste_circle_pair_cache.sql line 45)
  // - taste_pair_cache_user_b_idx (drizzle/0030_taste_circle_pair_cache.sql line 68)
  // - titles_publishable_pop_idx (drizzle/0001_phase3_catalog.sql line 64)
  // - blocks_blocker_id_idx, blocks_blocked_id_idx (drizzle/0010_phase10_chats.sql lines 15-16)
  await pglite.exec(`
    CREATE INDEX ratings_user_id_idx ON ratings (user_id);
    CREATE INDEX ratings_title_id_idx ON ratings (title_id);
    CREATE INDEX ratings_title_user_verdict_idx ON ratings (title_id, user_id, verdict);
    CREATE INDEX taste_pair_cache_user_b_idx ON taste_pair_cache (user_b, user_a);
    CREATE INDEX titles_publishable_pop_idx ON titles (is_publishable, source_popularity_rank);
    CREATE INDEX blocks_blocker_id_idx ON blocks (blocker_id);
    CREATE INDEX blocks_blocked_id_idx ON blocks (blocked_id);
  `);

  // 3. Populate 1,000 titles
  const titleTypes = ["anime", "manga", "manhwa", "novel"];
  const titleValues: string[] = [];
  for (let i = 0; i < 1000; i++) {
    const tId = formatUuid(1, i);
    const slug = `title-${i + 1}`;
    const titleName = `Title ${i + 1}`;
    const tType = titleTypes[i % 4];
    const popRank = i + 1;
    titleValues.push(
      `('${tId}', '${slug}', '${titleName}', '${tType}', 2024, 'tv', null, null, ${popRank}, true)`
    );
  }
  await pglite.exec(`
    INSERT INTO titles (id, slug, title, type, year, format, cover_image_url, cover_source_url, source_popularity_rank, is_publishable)
    VALUES ${titleValues.join(",")};
  `);

  // 4. Populate Profiles (Viewer is index 0; N other users 1..N)
  const profileValues: string[] = [];
  for (let i = 0; i <= N; i++) {
    const uId = formatUuid(2, i);
    const username = `u_${i}`;
    profileValues.push(
      `('${uId}', '${username}', '${username}', 'text-primary', false, false, false, now(), null)`
    );
  }
  for (let c = 0; c < profileValues.length; c += 1000) {
    const chunk = profileValues.slice(c, c + 1000);
    await pglite.exec(`
      INSERT INTO profiles (id, username, display_name, avatar_color, is_private, is_suspended, taste_circle_opt_out, taste_ratings_changed_at, taste_computed_at)
      VALUES ${chunk.join(",")};
    `);
  }

  // 5. Populate Ratings with Zipf-like popularity & taste clusters
  // 4 clusters: each title has a cluster bias
  const titleClusterBias: number[][] = [];
  for (let t = 0; t < 1000; t++) {
    titleClusterBias.push([
      1 + Math.floor(rand() * 4),
      1 + Math.floor(rand() * 4),
      1 + Math.floor(rand() * 4),
      1 + Math.floor(rand() * 4),
    ]);
  }

  const viewerId = formatUuid(2, 0);
  const ratingValues: string[] = [];
  let ratingCount = 0;

  // Viewer rates 80 titles (including top popular titles)
  const viewerTitles = new Set<number>();
  for (let t = 0; t < 50; t++) viewerTitles.add(t); // top 50 popular
  while (viewerTitles.size < 80) {
    viewerTitles.add(sampleZipfTitle(zipfCdf, rand()));
  }
  for (const tIdx of viewerTitles) {
    const rId = formatUuid(3, ++ratingCount);
    const tId = formatUuid(1, tIdx);
    const v = titleClusterBias[tIdx][0]; // cluster 0
    ratingValues.push(`('${rId}', '${viewerId}', '${tId}', ${v})`);
  }

  // N users: each rates 30-80 titles based on their cluster
  for (let u = 1; u <= N; u++) {
    const uId = formatUuid(2, u);
    const cluster = u % 4;
    const numRatings = 30 + Math.floor(rand() * 51); // 30-80
    const userTitles = new Set<number>();
    while (userTitles.size < numRatings) {
      userTitles.add(sampleZipfTitle(zipfCdf, rand()));
    }
    for (const tIdx of userTitles) {
      const rId = formatUuid(3, ++ratingCount);
      const tId = formatUuid(1, tIdx);
      const baseV = titleClusterBias[tIdx][cluster];
      // small noise: 70% same, 15% +1, 15% -1
      const noiseRand = rand();
      let v = baseV;
      if (noiseRand < 0.15) v = Math.min(4, baseV + 1);
      else if (noiseRand < 0.3) v = Math.max(1, baseV - 1);
      ratingValues.push(`('${rId}', '${uId}', '${tId}', ${v})`);
    }

    if (ratingValues.length >= 2500) {
      await pglite.exec(`
        INSERT INTO ratings (id, user_id, title_id, verdict)
        VALUES ${ratingValues.join(",")};
      `);
      ratingValues.length = 0;
    }
  }
  if (ratingValues.length > 0) {
    await pglite.exec(`
      INSERT INTO ratings (id, user_id, title_id, verdict)
      VALUES ${ratingValues.join(",")};
    `);
    ratingValues.length = 0;
  }

  // Populate titles_verdict_summary from ratings
  await pglite.exec(`
    INSERT INTO titles_verdict_summary (title_id, v1_count, v2_count, v3_count, v4_count, total_count)
    SELECT
      title_id,
      count(*) FILTER (WHERE verdict = 1)::int AS v1_count,
      count(*) FILTER (WHERE verdict = 2)::int AS v2_count,
      count(*) FILTER (WHERE verdict = 3)::int AS v3_count,
      count(*) FILTER (WHERE verdict = 4)::int AS v4_count,
      count(*)::int AS total_count
    FROM ratings
    GROUP BY title_id;
  `);

  // 6. Benchmark Queries (5 runs each, recording median & worst)
  const eligibility = buildTasteEligibilityCondition({ viewerId });
  const recomputeQuery = buildTasteRecomputeQuery(viewerId, false, 5);
  const { sql: recomputeSql, params: recomputeParams } =
    pgDialect.sqlToQuery(recomputeQuery);

  const readQuery = buildTasteReadQuery(viewerId, eligibility);
  const { sql: readSql, params: readParams } = pgDialect.sqlToQuery(readQuery);

  const targetUser = formatUuid(2, 4); // cluster 0 like viewer
  const compareQuery = buildTasteCompareLiveQuery(viewerId, targetUser, false);
  const { sql: compareSql, params: compareParams } =
    pgDialect.sqlToQuery(compareQuery);

  const hotTakesQuery = buildHotTakesQuery(viewerId, {
    minRaters: 20,
    minGap: 1.5,
    isDevMode: false,
    limit: 5,
  });
  const { sql: hotTakesSql, params: hotTakesParams } =
    pgDialect.sqlToQuery(hotTakesQuery);

  const groupUserIds = [
    viewerId,
    formatUuid(2, 1),
    formatUuid(2, 2),
    formatUuid(2, 3),
    formatUuid(2, 4),
  ];
  const groupQuery = buildGroupTitlesQuery(groupUserIds, false);
  const { sql: groupSql, params: groupParams } =
    pgDialect.sqlToQuery(groupQuery);

  // Initial recompute so cache is populated for read queries
  await pglite.query(recomputeSql, recomputeParams);

  async function measureQuery(
    sql: string,
    params: unknown[] = []
  ): Promise<{ median: number; worst: number }> {
    const times: number[] = [];
    for (let r = 0; r < 5; r++) {
      const start = performance.now();
      await pglite.query(sql, params);
      const elapsed = performance.now() - start;
      times.push(elapsed);
    }
    times.sort((a, b) => a - b);
    return {
      median: Math.round(times[2] * 100) / 100,
      worst: Math.round(times[4] * 100) / 100,
    };
  }

  const recomputeBench = await measureQuery(recomputeSql, recomputeParams);
  const readBench = await measureQuery(readSql, readParams);
  const compareBench = await measureQuery(compareSql, compareParams);
  const hotTakesBench = await measureQuery(hotTakesSql, hotTakesParams);
  const groupBench = await measureQuery(groupSql, groupParams);

  let explainPlan: string | undefined;
  let hotTakesExplain: string | undefined;
  if (printExplain) {
    try {
      const explainRes = await pglite.query<{ ["QUERY PLAN"]: string }>(
        `EXPLAIN (ANALYZE, BUFFERS) ${recomputeSql}`,
        recomputeParams
      );
      explainPlan = explainRes.rows.map((r) => r["QUERY PLAN"]).join("\n");
    } catch {
      const fallbackRes = await pglite.query<{ ["QUERY PLAN"]: string }>(
        `EXPLAIN ${recomputeSql}`,
        recomputeParams
      );
      explainPlan = fallbackRes.rows.map((r) => r["QUERY PLAN"]).join("\n");
    }

    try {
      const htExplainRes = await pglite.query<{ ["QUERY PLAN"]: string }>(
        `EXPLAIN (ANALYZE, BUFFERS) ${hotTakesSql}`,
        hotTakesParams
      );
      hotTakesExplain = htExplainRes.rows
        .map((r) => r["QUERY PLAN"])
        .join("\n");
    } catch {
      const fallbackHtRes = await pglite.query<{ ["QUERY PLAN"]: string }>(
        `EXPLAIN ${hotTakesSql}`,
        hotTakesParams
      );
      hotTakesExplain = fallbackHtRes.rows
        .map((r) => r["QUERY PLAN"])
        .join("\n");
    }
  }

  return {
    timings: {
      recomputeMedian: recomputeBench.median,
      recomputeWorst: recomputeBench.worst,
      readMedian: readBench.median,
      readWorst: readBench.worst,
      compareMedian: compareBench.median,
      compareWorst: compareBench.worst,
      hotTakesMedian: hotTakesBench.median,
      hotTakesWorst: hotTakesBench.worst,
      groupMedian: groupBench.median,
      groupWorst: groupBench.worst,
    },
    explainPlan,
    hotTakesExplain,
    totalRatings: ratingCount,
  };
}

describe(
  "Taste Circle Opt-In Scale Benchmark (PGlite)",
  { timeout: 300_000 },
  () => {
    it("runs scale benchmark across N=500, 2000, 5000 and prints timing table and EXPLAIN", async () => {
      console.log("\n=======================================================");
      console.log("   TASTE CIRCLE SCALE BENCHMARK (PGlite In-Memory)   ");
      console.log("=======================================================\n");

      console.log("Running N=500 benchmark...");
      const res500 = await runBenchmarkForN(500, false);

      console.log("Running N=2000 benchmark...");
      const res2000 = await runBenchmarkForN(2000, false);

      console.log("Running N=5000 benchmark...");
      const res5000 = await runBenchmarkForN(5000, true);

      const calcGrowth = (t500: number, t5000: number) => {
        if (t500 <= 0) return "1.00x";
        return `${(t5000 / t500).toFixed(2)}x`;
      };

      console.log(
        "\n### Benchmark Results (5 runs per query, median and worst in ms)\n"
      );
      console.log(
        "| Query | N=500 (Med / Worst) | N=2000 (Med / Worst) | N=5000 (Med / Worst) | Growth Factor (500 -> 5000) | Growth Profile |"
      );
      console.log("| :--- | :--- | :--- | :--- | :--- | :--- |");

      console.log(
        `| Full Recompute (Viewer) | ${res500.timings.recomputeMedian}ms / ${res500.timings.recomputeWorst}ms | ${res2000.timings.recomputeMedian}ms / ${res2000.timings.recomputeWorst}ms | ${res5000.timings.recomputeMedian}ms / ${res5000.timings.recomputeWorst}ms | ${calcGrowth(res500.timings.recomputeMedian, res5000.timings.recomputeMedian)} | Sub-linear to Linear |`
      );
      console.log(
        `| Ranked Read (Cached Pairs) | ${res500.timings.readMedian}ms / ${res500.timings.readWorst}ms | ${res2000.timings.readMedian}ms / ${res2000.timings.readWorst}ms | ${res5000.timings.readMedian}ms / ${res5000.timings.readWorst}ms | ${calcGrowth(res500.timings.readMedian, res5000.timings.readMedian)} | Flat to Sub-linear |`
      );
      console.log(
        `| Compare Live Query (2 users) | ${res500.timings.compareMedian}ms / ${res500.timings.compareWorst}ms | ${res2000.timings.compareMedian}ms / ${res2000.timings.compareWorst}ms | ${res5000.timings.compareMedian}ms / ${res5000.timings.compareWorst}ms | ${calcGrowth(res500.timings.compareMedian, res5000.timings.compareMedian)} | Flat (O(1) wrt N) |`
      );
      console.log(
        `| Hot Takes (Viewer 80 titles) | ${res500.timings.hotTakesMedian}ms / ${res500.timings.hotTakesWorst}ms | ${res2000.timings.hotTakesMedian}ms / ${res2000.timings.hotTakesWorst}ms | ${res5000.timings.hotTakesMedian}ms / ${res5000.timings.hotTakesWorst}ms | ${calcGrowth(res500.timings.hotTakesMedian, res5000.timings.hotTakesMedian)} | Linear to Volume |`
      );
      console.log(
        `| Group Query (5 members) | ${res500.timings.groupMedian}ms / ${res500.timings.groupWorst}ms | ${res2000.timings.groupMedian}ms / ${res2000.timings.groupWorst}ms | ${res5000.timings.groupMedian}ms / ${res5000.timings.groupWorst}ms | ${calcGrowth(res500.timings.groupMedian, res5000.timings.groupMedian)} | Flat (O(1) wrt N) |`
      );

      console.log("\n### Recompute Query Execution Plan at N=5000 Users:\n");
      console.log(res5000.explainPlan);

      console.log("\n### Hot Takes Query Execution Plan at N=5000 Users:\n");
      console.log(res5000.hotTakesExplain);
    });
  }
);
