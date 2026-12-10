import { displayTitleSql } from "@/features/catalog/display-title";
import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { and, eq, sql, asc, desc, type SQL } from "drizzle-orm";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import { buildTasteEligibilityCondition } from "./eligibility";
import {
  matchPercent,
  confidenceBand,
  rankScore,
  isLowVariety,
  compareMatches,
  type ConfidenceBand,
  type MatchCandidate,
} from "./scoring";
import { isTasteTwin } from "./twin";
import type { TasteCircleConfig } from "@/lib/validation/settings";
import type { MediaType } from "@/lib/types";
import { logger } from "@/lib/logger";

export interface GetTasteMatchesOptions {
  type?: MediaType;
  limit?: number;
  offset?: number;
}

export interface TypeMatchBreakdown {
  matchPercent: number;
  sharedCount: number;
}

export interface TasteMatchItem {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  matchPercent: number;
  sharedCount: number;
  confidence: ConfidenceBand;
  lowVariety: boolean;
  typeBreakdown?: Partial<Record<MediaType, TypeMatchBreakdown>>;
  isTasteTwin?: boolean;
}

export type TasteMatchesResult =
  | {
      status: "off";
      reason?: "disabled" | "opted_out" | "migration_not_applied";
    }
  | { status: "locked"; ratedCount: number; gate: number; goal: number }
  | {
      status: "ok";
      matches: TasteMatchItem[];
      total: number;
      ratedCount: number;
      goal: number;
      viewerLowVariety?: boolean;
    };

/**
 * Builds the SQL query for recomputing pair rows between the viewer and all users
 * who share rated publishable titles.
 */
export function buildTasteRecomputeQuery(
  viewerId: string,
  showDevUnpublished: boolean,
  minShared: number
) {
  const publishCheck = showDevUnpublished
    ? sql`true`
    : sql`t.is_publishable = true`;

  return sql`
    WITH viewer_ratings AS (
      SELECT r.title_id, r.verdict, t.type AS title_type
      FROM ${schema.ratings} r
      INNER JOIN ${schema.titles} t ON t.id = r.title_id
      WHERE r.user_id = ${viewerId}::uuid
        AND (${publishCheck})
    ),
    shared_ratings AS (
      SELECT 
        CASE WHEN ${viewerId}::uuid < r_other.user_id THEN ${viewerId}::uuid ELSE r_other.user_id END AS user_a,
        CASE WHEN ${viewerId}::uuid < r_other.user_id THEN r_other.user_id ELSE ${viewerId}::uuid END AS user_b,
        (5 - abs(vr.verdict - r_other.verdict)) AS pts,
        vr.title_type
      FROM viewer_ratings vr
      INNER JOIN ${schema.ratings} r_other ON r_other.title_id = vr.title_id AND r_other.user_id != ${viewerId}::uuid
    ),
    pair_aggregates AS (
      SELECT
        user_a,
        user_b,
        count(*)::int AS shared_count,
        sum(pts)::int AS points,
        count(*) FILTER (WHERE title_type = 'anime')::int AS shared_anime,
        coalesce(sum(pts) FILTER (WHERE title_type = 'anime'), 0)::int AS points_anime,
        count(*) FILTER (WHERE title_type = 'manga')::int AS shared_manga,
        coalesce(sum(pts) FILTER (WHERE title_type = 'manga'), 0)::int AS points_manga,
        count(*) FILTER (WHERE title_type = 'manhwa')::int AS shared_manhwa,
        coalesce(sum(pts) FILTER (WHERE title_type = 'manhwa'), 0)::int AS points_manhwa,
        count(*) FILTER (WHERE title_type = 'novel')::int AS shared_novel,
        coalesce(sum(pts) FILTER (WHERE title_type = 'novel'), 0)::int AS points_novel
      FROM shared_ratings
      GROUP BY user_a, user_b
      HAVING count(*) >= ${minShared}
    ),
    upserted AS (
      INSERT INTO ${schema.tastePairCache} (
        user_a, user_b, shared_count, points,
        shared_anime, points_anime,
        shared_manga, points_manga,
        shared_manhwa, points_manhwa,
        shared_novel, points_novel,
        updated_at
      )
      SELECT 
        user_a, user_b, shared_count, points,
        shared_anime, points_anime,
        shared_manga, points_manga,
        shared_manhwa, points_manhwa,
        shared_novel, points_novel,
        now()
      FROM pair_aggregates
      ORDER BY user_a, user_b
      ON CONFLICT (user_a, user_b) DO UPDATE SET
        shared_count = EXCLUDED.shared_count,
        points = EXCLUDED.points,
        shared_anime = EXCLUDED.shared_anime,
        points_anime = EXCLUDED.points_anime,
        shared_manga = EXCLUDED.shared_manga,
        points_manga = EXCLUDED.points_manga,
        shared_manhwa = EXCLUDED.shared_manhwa,
        points_manhwa = EXCLUDED.points_manhwa,
        shared_novel = EXCLUDED.shared_novel,
        points_novel = EXCLUDED.points_novel,
        updated_at = now()
      RETURNING user_a, user_b, (xmax = 0) AS is_insert, shared_count, points
    ),
    deleted AS (
      DELETE FROM ${schema.tastePairCache}
      WHERE (user_a = ${viewerId}::uuid OR user_b = ${viewerId}::uuid)
        AND (user_a, user_b) NOT IN (SELECT user_a, user_b FROM pair_aggregates)
      RETURNING user_a, user_b
    )
    SELECT u.user_a, u.user_b, u.is_insert, u.shared_count, u.points
    FROM upserted u
    LEFT JOIN (SELECT count(*) AS del_cnt FROM deleted) d ON true;
  `;
}

/**
 * Builds the SQL query for reading candidate match rows from taste_pair_cache
 * joined with profiles and filtered by eligibility.
 */
export function buildTasteReadQuery(
  viewerId: string,
  eligibilityCondition: SQL
) {
  return sql`
    SELECT 
      c.user_a,
      c.user_b,
      c.shared_count,
      c.points,
      c.shared_anime,
      c.points_anime,
      c.shared_manga,
      c.points_manga,
      c.shared_manhwa,
      c.points_manhwa,
      c.shared_novel,
      c.points_novel,
      ${schema.profiles.id} AS candidate_id,
      ${schema.profiles.username},
      ${schema.profiles.displayName},
      ${schema.profiles.avatarColor}
    FROM ${schema.tastePairCache} c
    INNER JOIN ${schema.profiles} ON ${schema.profiles.id} = (CASE WHEN c.user_a = ${viewerId}::uuid THEN c.user_b ELSE c.user_a END)
    WHERE (c.user_a = ${viewerId}::uuid OR c.user_b = ${viewerId}::uuid)
      AND (${eligibilityCondition})
  `;
}

/**
 * Dispatches taste match notifications after a recompute.
 * Strictly opt-in, rate limited, and best-effort.
 */
export async function triggerMatchNotificationsAfterRecompute({
  viewerId,
  upsertedPairs,
  config,
}: {
  viewerId: string;
  upsertedPairs: Array<{
    user_a: string;
    user_b: string;
    is_insert: boolean;
    shared_count: number;
    points: number;
  }>;
  config: TasteCircleConfig;
}): Promise<number> {
  if (!config.notificationsEnabled) return 0;

  // 1. Filter for newly inserted pairs meeting minimum shared and match %
  const qualifyingPairs = upsertedPairs.filter((p) => {
    if (!p.is_insert) return false;
    const shared = Number(p.shared_count);
    if (shared < config.minShared) return false;
    const pct = matchPercent(Number(p.points), shared, config.minShared);
    if (pct === null || pct < config.minMatchPercent) return false;
    return true;
  });

  if (qualifyingPairs.length === 0) return 0;

  // 2. Identify candidate counterparts (B != viewerId)
  // Deduplicate so B receives at most one notification per recompute run
  const candidateCounterpartIds = new Set<string>();
  for (const pair of qualifyingPairs) {
    const counterpartId = pair.user_a === viewerId ? pair.user_b : pair.user_a;
    if (counterpartId && counterpartId !== viewerId) {
      candidateCounterpartIds.add(counterpartId);
    }
  }

  if (candidateCounterpartIds.size === 0) return 0;

  const candidateIdsArray = Array.from(candidateCounterpartIds);
  const cooldownDays = config.notifyCooldownDays ?? 7;

  // 3. Atomically check recipient eligibility & cooldown, update timestamp, and insert notifications
  const notifyQuery = sql`
    WITH eligible_recipients AS (
      SELECT p.id
      FROM ${schema.profiles} p
      WHERE p.id IN (${sql.join(
        candidateIdsArray.map((id) => sql`${id}::uuid`),
        sql`, `
      )})
        AND p.taste_match_notifications = true
        AND p.is_suspended = false
        AND p.taste_circle_opt_out = false
        AND (
          p.taste_last_notified_at IS NULL
          OR p.taste_last_notified_at <= now() - (${cooldownDays} || ' days')::interval
        )
        AND NOT EXISTS (
          SELECT 1 FROM ${schema.blocks} b
          WHERE (b.blocker_id = ${viewerId}::uuid AND b.blocked_id = p.id)
             OR (b.blocker_id = p.id AND b.blocked_id = ${viewerId}::uuid)
        )
        AND (
          p.is_private = false
          OR EXISTS (
            SELECT 1 FROM ${schema.follows} f
            WHERE f.follower_id = ${viewerId}::uuid
              AND f.following_id = p.id
              AND f.status = 'accepted'
          )
        )
        AND (
          (SELECT is_private FROM ${schema.profiles} WHERE id = ${viewerId}::uuid) = false
          OR EXISTS (
            SELECT 1 FROM ${schema.follows} f
            WHERE f.follower_id = p.id
              AND f.following_id = ${viewerId}::uuid
              AND f.status = 'accepted'
          )
        )
    ),
    updated_profiles AS (
      UPDATE ${schema.profiles}
      SET taste_last_notified_at = now()
      WHERE id IN (SELECT id FROM eligible_recipients)
      RETURNING id
    ),
    inserted_notifications AS (
      INSERT INTO ${schema.notifications} (recipient_id, type, is_read)
      SELECT id, 'taste_matches', false
      FROM eligible_recipients
      RETURNING id
    )
    SELECT count(*)::int AS count FROM inserted_notifications;
  `;

  const res = await db.execute<{ count: number }>(notifyQuery);
  const rows = Array.isArray(res)
    ? res
    : ((res as { rows?: Array<{ count: number }> }).rows ?? []);
  return Number(rows[0]?.count ?? 0);
}

/**
 * Fetches Taste Circle matches for an authenticated viewer.
 *
 * Invariants enforced:
 * - Eligibility checked on EVERY read (never cached): not self, not suspended, not private, not opted out, no two-way block.
 * - Minimum shared count threshold enforced before any percentage exists.
 * - Returns ONLY public profile header data and match aggregates. Zero verdicts, zero library items, zero total rating counts.
 * - Fails soft if database migration is not yet applied.
 */
export async function getTasteMatches(
  viewerId: string,
  options: GetTasteMatchesOptions = {}
): Promise<TasteMatchesResult> {
  try {
    // 1. Check master configuration switch
    const configRes = await getCachedTasteCircleConfigSetting();
    const config = configRes.value;
    if (!config.enabled) {
      return { status: "off", reason: "disabled" };
    }

    // 2. Fetch viewer profile flags (fail soft if migration columns missing)
    let viewerProfile: {
      tasteCircleOptOut: boolean;
      tasteRatingsChangedAt: Date;
      tasteComputedAt: Date | null;
    } | null = null;

    try {
      const [row] = await db
        .select({
          tasteCircleOptOut: schema.profiles.tasteCircleOptOut,
          tasteRatingsChangedAt: schema.profiles.tasteRatingsChangedAt,
          tasteComputedAt: schema.profiles.tasteComputedAt,
        })
        .from(schema.profiles)
        .where(eq(schema.profiles.id, viewerId))
        .limit(1);

      if (row) {
        viewerProfile = row;
      }
    } catch (err: unknown) {
      logger.warn(
        "Taste Circle profile query failed (migration may be unapplied):",
        err
      );
      return { status: "off", reason: "migration_not_applied" };
    }

    if (!viewerProfile || viewerProfile.tasteCircleOptOut) {
      return { status: "off", reason: "opted_out" };
    }

    // 3. Count viewer's publishable ratings
    const showDevUnpublished = isDevUnpublishedMode();
    const publishCheck = showDevUnpublished
      ? sql`true`
      : eq(schema.titles.isPublishable, true);

    const [countRow] = await db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(schema.ratings)
      .innerJoin(schema.titles, eq(schema.ratings.titleId, schema.titles.id))
      .where(and(eq(schema.ratings.userId, viewerId), publishCheck));

    const ratedCount = Number(countRow?.count || 0);

    // 4. Rating gate check
    if (ratedCount < config.gateRatings) {
      return {
        status: "locked",
        ratedCount,
        gate: config.gateRatings,
        goal: config.goalRatings,
      };
    }

    // 4b. Check if viewer's own ratings trigger low-variety heuristic
    let viewerLowVariety = false;
    if (ratedCount >= 10) {
      try {
        const viewerDistRows = await db
          .select({
            verdict: schema.ratings.verdict,
            count: sql<number>`cast(count(*) as int)`,
          })
          .from(schema.ratings)
          .innerJoin(
            schema.titles,
            eq(schema.ratings.titleId, schema.titles.id)
          )
          .where(and(eq(schema.ratings.userId, viewerId), publishCheck))
          .groupBy(schema.ratings.verdict);

        const viewerDist: Record<number, number> = {};
        for (const row of viewerDistRows) {
          viewerDist[row.verdict] = Number(row.count);
        }
        viewerLowVariety = isLowVariety(viewerDist);
      } catch (distErr: unknown) {
        logger.warn("Failed to check viewer rating variety:", distErr);
      }
    }

    // 5. Check if pair cache recomputation is needed for viewer
    const isCacheStale =
      !viewerProfile.tasteComputedAt ||
      viewerProfile.tasteComputedAt < viewerProfile.tasteRatingsChangedAt ||
      Date.now() - viewerProfile.tasteComputedAt.getTime() >
        config.cacheMinutes * 60 * 1000;

    if (isCacheStale) {
      try {
        const recomputeQuery = buildTasteRecomputeQuery(
          viewerId,
          showDevUnpublished,
          config.minShared
        );
        let recomputeResult: Array<{
          user_a: string;
          user_b: string;
          is_insert: boolean;
          shared_count: number;
          points: number;
        }> = [];

        await db.transaction(async (tx) => {
          const res = await tx.execute<{
            user_a: string;
            user_b: string;
            is_insert: boolean;
            shared_count: number;
            points: number;
          }>(recomputeQuery);
          recomputeResult = Array.isArray(res)
            ? res
            : ((res as { rows?: typeof recomputeResult }).rows ?? []);

          await tx
            .update(schema.profiles)
            .set({ tasteComputedAt: sql`now()` })
            .where(eq(schema.profiles.id, viewerId));
        });

        // Best effort: trigger match notifications if enabled
        if (config.notificationsEnabled) {
          try {
            await triggerMatchNotificationsAfterRecompute({
              viewerId,
              upsertedPairs: recomputeResult,
              config,
            });
          } catch (notifErr: unknown) {
            logger.warn(
              "Taste match notifications dispatch failed (best effort):",
              notifErr
            );
          }
        }
      } catch (recomputeErr: unknown) {
        logger.warn(
          "Taste pair cache recompute failed (migration may be unapplied):",
          recomputeErr
        );
        return { status: "off", reason: "migration_not_applied" };
      }
    }

    // 6. Read pair cache with live eligibility check
    const eligibilityCondition = buildTasteEligibilityCondition({ viewerId });
    const readQuery = buildTasteReadQuery(viewerId, eligibilityCondition);

    type RawPairRow = {
      user_a: string;
      user_b: string;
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
      candidate_id: string;
      username: string;
      display_name: string | null;
      avatar_color: string;
    };

    let rawRows: RawPairRow[] = [];
    try {
      const res = await db.execute<RawPairRow>(readQuery);
      rawRows = Array.isArray(res)
        ? (res as unknown as RawPairRow[])
        : ((res as unknown as { rows?: RawPairRow[] }).rows ?? []);
    } catch (readErr: unknown) {
      logger.warn(
        "Taste pair cache read query failed (migration may be unapplied):",
        readErr
      );
      return { status: "off", reason: "migration_not_applied" };
    }

    if (rawRows.length === 0) {
      return {
        status: "ok",
        matches: [],
        total: 0,
        ratedCount,
        goal: config.goalRatings,
        viewerLowVariety,
      };
    }

    // 7. Check low-variety status for candidate users in batch
    const candidateIds = rawRows.map((r) => r.candidate_id);
    const lowVarietyMap = new Map<string, boolean>();

    if (candidateIds.length > 0) {
      try {
        const ratingDistRows = await db
          .select({
            userId: schema.ratings.userId,
            verdict: schema.ratings.verdict,
            count: sql<number>`cast(count(*) as int)`,
          })
          .from(schema.ratings)
          .innerJoin(
            schema.titles,
            eq(schema.ratings.titleId, schema.titles.id)
          )
          .where(
            and(sql`${schema.ratings.userId} IN ${candidateIds}`, publishCheck)
          )
          .groupBy(schema.ratings.userId, schema.ratings.verdict);

        const userDistMap = new Map<string, Record<number, number>>();
        for (const row of ratingDistRows) {
          if (!userDistMap.has(row.userId)) {
            userDistMap.set(row.userId, {});
          }
          userDistMap.get(row.userId)![row.verdict] = Number(row.count);
        }

        for (const cid of candidateIds) {
          const dist = userDistMap.get(cid) || {};
          lowVarietyMap.set(cid, isLowVariety(dist));
        }
      } catch (distErr: unknown) {
        logger.warn("Failed to fetch candidate rating distributions:", distErr);
      }
    }

    // 8. Filter by minimum thresholds, score, and rank
    interface EvaluatedCandidate extends MatchCandidate {
      item: TasteMatchItem;
    }

    const evaluated: EvaluatedCandidate[] = [];

    for (const row of rawRows) {
      // If filtering by specific type (anime, manga, manhwa, novel)
      let effectiveShared = row.shared_count;
      let effectivePoints = row.points;

      if (options.type === "anime") {
        effectiveShared = row.shared_anime;
        effectivePoints = row.points_anime;
      } else if (options.type === "manga") {
        effectiveShared = row.shared_manga;
        effectivePoints = row.points_manga;
      } else if (options.type === "manhwa") {
        effectiveShared = row.shared_manhwa;
        effectivePoints = row.points_manhwa;
      } else if (options.type === "novel") {
        effectiveShared = row.shared_novel;
        effectivePoints = row.points_novel;
      }

      const threshold = options.type ? config.minTypeShared : config.minShared;
      if (effectiveShared < threshold) {
        continue;
      }

      const percent = matchPercent(effectivePoints, effectiveShared, threshold);
      if (percent === null || percent < config.minMatchPercent) {
        continue;
      }

      const conf = confidenceBand(effectiveShared, threshold);
      if (!conf) {
        continue;
      }

      const score = rankScore(
        effectivePoints,
        effectiveShared,
        config.baselinePercent / 100, // b
        config.minShared // k
      );

      // Build type breakdown where per-type minimum is met
      const typeBreakdown: Partial<Record<MediaType, TypeMatchBreakdown>> = {};
      const typePairs: Array<[MediaType, number, number]> = [
        ["anime", row.points_anime, row.shared_anime],
        ["manga", row.points_manga, row.shared_manga],
        ["manhwa", row.points_manhwa, row.shared_manhwa],
        ["novel", row.points_novel, row.shared_novel],
      ];

      for (const [mType, pts, cnt] of typePairs) {
        if (cnt >= config.minTypeShared) {
          const typePct = matchPercent(pts, cnt, config.minTypeShared);
          if (typePct !== null) {
            typeBreakdown[mType] = {
              matchPercent: typePct,
              sharedCount: cnt,
            };
          }
        }
      }

      const isCandidateLowVariety = Boolean(
        lowVarietyMap.get(row.candidate_id)
      );

      const isTwin = isTasteTwin({
        matchPercent: percent,
        sharedCount: effectiveShared,
        twinEnabled: config.twinEnabled ?? true,
        twinMinPercent: config.twinMinPercent ?? 85,
        twinMinShared: config.twinMinShared ?? 25,
      });

      const matchItem: TasteMatchItem = {
        id: row.candidate_id,
        username: row.username,
        displayName: row.display_name,
        avatarColor: row.avatar_color,
        matchPercent: percent,
        sharedCount: effectiveShared,
        confidence: conf,
        lowVariety: isCandidateLowVariety,
        isTasteTwin: isTwin,
        ...(Object.keys(typeBreakdown).length > 0 ? { typeBreakdown } : {}),
      };

      evaluated.push({
        userId: row.candidate_id,
        rankScore: score,
        sharedCount: effectiveShared,
        lowVariety: isCandidateLowVariety,
        item: matchItem,
      });
    }

    // 9. Deterministic tie-broken sorting
    evaluated.sort(compareMatches);

    const total = evaluated.length;
    const offset = Math.max(0, options.offset || 0);
    const limit = Math.min(Math.max(1, options.limit || 20), 100);
    const paged = evaluated.slice(offset, offset + limit).map((e) => e.item);

    return {
      status: "ok",
      matches: paged,
      total,
      ratedCount,
      goal: config.goalRatings,
      viewerLowVariety,
    };
  } catch (error: unknown) {
    logger.error("getTasteMatches uncaught error:", error);
    return { status: "off", reason: "migration_not_applied" };
  }
}

export interface UnratedTitleItem {
  id: string;
  slug: string;
  title: string;
  type: MediaType;
  year: number | null;
  format: string | null;
  coverImageUrl: string | null;
}

export interface GetUnratedTitlesOptions {
  type?: MediaType;
  limit?: number;
}

/**
 * Returns popular publishable titles that the viewer has not yet rated,
 * used by the rating picker on the Taste Circle locked state.
 */
export async function getUnratedTitlesForViewer(
  viewerId: string,
  options: GetUnratedTitlesOptions = {}
): Promise<UnratedTitleItem[]> {
  const showDevUnpublished = isDevUnpublishedMode();
  const publishCond = showDevUnpublished
    ? undefined
    : eq(schema.titles.isPublishable, true);

  const notRatedCondition = sql`NOT EXISTS (
    SELECT 1 FROM ${schema.ratings} r
    WHERE r.title_id = ${schema.titles.id}
      AND r.user_id = ${viewerId}::uuid
  )`;

  const conditions = [notRatedCondition];
  if (publishCond) conditions.push(publishCond);
  if (options.type) conditions.push(eq(schema.titles.type, options.type));

  const limit = Math.min(Math.max(1, options.limit || 12), 48);

  try {
    const rows = await db
      .select({
        id: schema.titles.id,
        slug: schema.titles.slug,
        title: displayTitleSql(),
        type: schema.titles.type,
        year: schema.titles.year,
        format: schema.titles.format,
        coverImageUrl: schema.titles.coverSourceUrl,
      })
      .from(schema.titles)
      .where(and(...conditions))
      .orderBy(
        asc(schema.titles.sourcePopularityRank),
        desc(schema.titles.year),
        desc(schema.titles.createdAt)
      )
      .limit(limit);

    return rows as UnratedTitleItem[];
  } catch (err) {
    logger.error("getUnratedTitlesForViewer error:", err);
    return [];
  }
}
