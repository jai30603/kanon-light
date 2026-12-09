import { sql } from "drizzle-orm";
import { db } from "@/db";
import { logger } from "@/lib/logger";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import { requireAdmin } from "@/features/admin/auth";

export type HistogramBucket = {
  bucket: string;
  count: number;
};

export type TasteDiagnosticsData = {
  eligibleUsersCount: number;
  usersAtOrAboveGateCount: number;
  lowVarietyUsersCount: number;
  cachedPairsCount: number;
  usersOptedInToMatchNotificationsCount: number;
  histogram: HistogramBucket[];
};

export type TasteDiagnosticsResult =
  | {
      status: "ready";
      data: TasteDiagnosticsData;
    }
  | {
      status: "migration_not_applied";
      message: string;
    }
  | {
      status: "error";
      message: string;
    };

/**
 * Aggregates privacy-safe diagnostics for Taste Circle.
 * Strictly calculates aggregate statistics:
 * - eligibleUsersCount: count of active users who have not opted out and are not suspended/private
 * - usersAtOrAboveGateCount: count of users with >= gateRatings publishable ratings
 * - lowVarietyUsersCount: count of users with >= 10 ratings where > 80% are one verdict
 * - cachedPairsCount: count of computed pairs currently in taste_pair_cache
 * - histogram: match percentages in 10-point buckets over cached pairs
 *
 * Exposes zero usernames, user IDs, or individual title ratings.
 * Fails soft if migration 0030 is not yet applied.
 */
export async function getTasteDiagnostics(): Promise<TasteDiagnosticsResult> {
  // Admin-only: verify here instead of trusting the caller.
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  try {
    const configRes = await getCachedTasteCircleConfigSetting();
    const config = configRes.value;

    const devMode = isDevUnpublishedMode();
    const publishableSql = devMode ? sql`true` : sql`t.is_publishable = true`;

    // 1. Eligible users count (not suspended, not private, not opted out)
    const eligibleQuery = sql`
      SELECT count(*)::int AS count
      FROM profiles
      WHERE is_suspended = false
        AND is_private = false
        AND taste_circle_opt_out = false;
    `;

    // 2. Users at or above rating gate (with >= gateRatings publishable ratings)
    const gateQuery = sql`
      WITH user_rating_counts AS (
        SELECT r.user_id
        FROM ratings r
        INNER JOIN titles t ON t.id = r.title_id
        INNER JOIN profiles p ON p.id = r.user_id
        WHERE (${publishableSql})
          AND p.is_suspended = false
          AND p.is_private = false
          AND p.taste_circle_opt_out = false
        GROUP BY r.user_id
        HAVING count(*) >= ${config.gateRatings}
      )
      SELECT count(*)::int AS count FROM user_rating_counts;
    `;

    // 3. Low variety users count (>= 10 ratings with > 80% one verdict)
    const lowVarietyQuery = sql`
      WITH verdict_counts AS (
        SELECT 
          r.user_id,
          r.verdict,
          count(*)::int AS cnt
        FROM ratings r
        INNER JOIN titles t ON t.id = r.title_id
        WHERE (${publishableSql})
        GROUP BY r.user_id, r.verdict
      ),
      user_totals AS (
        SELECT 
          user_id,
          sum(cnt)::int AS total_ratings,
          max(cnt)::int AS max_single_verdict
        FROM verdict_counts
        GROUP BY user_id
        HAVING sum(cnt) >= 10
      )
      SELECT count(*)::int AS count
      FROM user_totals
      WHERE (max_single_verdict * 5) > (total_ratings * 4);
    `;

    // 4. Cached pairs count
    const cachedPairsQuery = sql`
      SELECT count(*)::int AS count FROM taste_pair_cache;
    `;

    // 4b. Users opted in to match notifications
    const optedInNotificationsQuery = sql`
      SELECT count(*)::int AS count
      FROM profiles
      WHERE taste_match_notifications = true
        AND is_suspended = false
        AND taste_circle_opt_out = false;
    `;

    // 5. Histogram (10-point buckets over cached pair rows with shared_count >= minShared)
    const histogramQuery = sql`
      WITH pair_scores AS (
        SELECT 
          round(100.0 * points / (3.0 * shared_count))::int AS pct
        FROM taste_pair_cache
        WHERE shared_count >= ${config.minShared}
      ),
      bucketed AS (
        SELECT 
          CASE 
            WHEN pct < 10 THEN '0-9'
            WHEN pct < 20 THEN '10-19'
            WHEN pct < 30 THEN '20-29'
            WHEN pct < 40 THEN '30-39'
            WHEN pct < 50 THEN '40-49'
            WHEN pct < 60 THEN '50-59'
            WHEN pct < 70 THEN '60-69'
            WHEN pct < 80 THEN '70-79'
            WHEN pct < 90 THEN '80-89'
            ELSE '90-100'
          END AS bucket
        FROM pair_scores
      )
      SELECT bucket, count(*)::int AS count
      FROM bucketed
      GROUP BY bucket;
    `;

    // Execute queries
    const [
      eligibleRes,
      gateRes,
      lowVarietyRes,
      cachedRes,
      histRes,
      optedInNotifsRes,
    ] = await Promise.all([
      db.execute<{ count: number }>(eligibleQuery),
      db.execute<{ count: number }>(gateQuery),
      db.execute<{ count: number }>(lowVarietyQuery),
      db.execute<{ count: number }>(cachedPairsQuery),
      db.execute<{ bucket: string; count: number }>(histogramQuery),
      db.execute<{ count: number }>(optedInNotificationsQuery),
    ]);

    const getCount = (res: unknown): number => {
      const arr = Array.isArray(res)
        ? res
        : ((res as { rows?: Array<{ count: number }> }).rows ?? []);
      return (arr[0] as { count?: number })?.count ?? 0;
    };

    const eligibleUsersCount = getCount(eligibleRes);
    const usersAtOrAboveGateCount = getCount(gateRes);
    const lowVarietyUsersCount = getCount(lowVarietyRes);
    const cachedPairsCount = getCount(cachedRes);
    const usersOptedInToMatchNotificationsCount = getCount(optedInNotifsRes);

    const histRows = Array.isArray(histRes)
      ? (histRes as Array<{ bucket: string; count: number }>)
      : ((histRes as { rows?: Array<{ bucket: string; count: number }> })
          .rows ?? []);

    const bucketCounts = new Map<string, number>();
    for (const r of histRows) {
      bucketCounts.set(r.bucket, Number(r.count) || 0);
    }

    const standardBuckets = [
      "0-9",
      "10-19",
      "20-29",
      "30-39",
      "40-49",
      "50-59",
      "60-69",
      "70-79",
      "80-89",
      "90-100",
    ];

    const histogram: HistogramBucket[] = standardBuckets.map((b) => ({
      bucket: b,
      count: bucketCounts.get(b) ?? 0,
    }));

    return {
      status: "ready",
      data: {
        eligibleUsersCount,
        usersAtOrAboveGateCount,
        lowVarietyUsersCount,
        cachedPairsCount,
        usersOptedInToMatchNotificationsCount,
        histogram,
      },
    };
  } catch (err: unknown) {
    console.error("Taste diagnostics query failed:", err);
    logger.error("Taste diagnostics query failed:", err);

    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes("taste_pair_cache") ||
      msg.includes("taste_circle_opt_out") ||
      msg.includes("does not exist") ||
      msg.includes("42P01") ||
      msg.includes("42703")
    ) {
      return {
        status: "migration_not_applied",
        message:
          "Taste Circle database tables or columns are not yet applied. Please apply migration 0030_taste_circle_pair_cache.sql.",
      };
    }

    return {
      status: "error",
      message:
        "An unexpected error occurred while querying Taste Circle diagnostics.",
    };
  }
}
