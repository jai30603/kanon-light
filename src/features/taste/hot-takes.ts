import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { sql } from "drizzle-orm";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import type { MediaType } from "@/lib/types";
import { logger } from "@/lib/logger";

export type CommunityVerdictLabel =
  "Skip" | "Decent" | "Recommended" | "Masterpiece";

export interface HotTakeItem {
  id: string;
  slug: string;
  title: string;
  type: MediaType;
  year: number | null;
  coverImageUrl: string | null;
  viewerVerdict: 1 | 2 | 3 | 4;
  communityVerdictLabel: CommunityVerdictLabel;
}

export function formatCommunityVerdictLabel(
  roundedVerdict: number
): CommunityVerdictLabel {
  switch (roundedVerdict) {
    case 1:
      return "Skip";
    case 2:
      return "Decent";
    case 3:
      return "Recommended";
    case 4:
      return "Masterpiece";
    default:
      return roundedVerdict <= 1
        ? "Skip"
        : roundedVerdict >= 4
          ? "Masterpiece"
          : "Recommended";
  }
}

export interface BuildHotTakesQueryOptions {
  minRaters: number;
  minGap: number;
  limit?: number;
  isDevMode?: boolean;
}

/**
 * Builds the canonical Hot Takes SQL query.
 *
 * Invariants enforced:
 * 1. Publishable titles only (with dev mode override).
 * 2. Viewer rated the title (vr.user_id = viewerId).
 * 3. Community raters and average exclude the viewer by subtracting the viewer's own verdict
 *    from trigger-maintained per-title counts (titles_verdict_summary):
 *    average = (sum - viewer) / (count - 1).
 * 4. Aligned with title-page aggregates: counts in titles_verdict_summary include all ratings;
 *    deleted users are cascaded/excluded by foreign key.
 * 5. Minimum other rater threshold enforced ((s.total_count - 1) >= minRaters).
 * 6. Minimum disagreement gap enforced (abs(vr.verdict - comm_avg) >= minGap).
 * 7. Results capped (default 5). SCALE NOTE: The query joins trigger-maintained
 *    titles_verdict_summary on PK (title_id) for only the titles the viewer rated,
 *    achieving O(1) PK lookup per title instead of aggregating the entire ratings table.
 * 8. PRIVACY: Only rounded community verdict is returned for label derivation.
 *    Exact average, rater count, and other users' individual verdicts are NEVER returned.
 */
export function buildHotTakesQuery(
  viewerId: string,
  options: BuildHotTakesQueryOptions
) {
  const limit = options.limit ?? 5;
  const publishCheck = options.isDevMode
    ? sql`true`
    : sql`t.is_publishable = true`;

  const commSumSql = sql`((1 * s.v1_count + 2 * s.v2_count + 3 * s.v3_count + 4 * s.v4_count) - vr.verdict)`;
  const commCountSql = sql`(s.total_count - 1)`;
  const commAvgSql = sql`(${commSumSql}::numeric / nullif(${commCountSql}, 0))`;
  const gapSql = sql`abs(vr.verdict - ${commAvgSql})`;

  return sql`
    SELECT
      t.id AS title_id,
      t.slug,
      t.title,
      t.type,
      t.year,
      t.cover_source_url,
      vr.verdict AS viewer_verdict,
      round(${commAvgSql}, 0)::int AS rounded_community_verdict,
      ${gapSql}::float AS gap
    FROM ${schema.ratings} vr
    INNER JOIN ${schema.titles} t ON t.id = vr.title_id
    INNER JOIN ${schema.titlesVerdictSummary} s ON s.title_id = vr.title_id
    WHERE vr.user_id = ${viewerId}::uuid
      AND (${publishCheck})
      AND ${commCountSql} >= ${options.minRaters}
      AND ${gapSql} >= ${options.minGap}
    ORDER BY ${gapSql} DESC, t.id ASC
    LIMIT ${limit};
  `;
}

/**
 * Fetches up to 5 hot takes for the authenticated viewer.
 * Returns an empty array if disabled or if none qualify.
 */
export async function getHotTakesForViewer(
  viewerId: string,
  options: {
    minRaters?: number;
    minGap?: number;
    limit?: number;
  } = {}
): Promise<HotTakeItem[]> {
  try {
    const configRes = await getCachedTasteCircleConfigSetting();
    const config = configRes.value;

    if (!config.enabled || config.hotTakesEnabled === false) {
      return [];
    }

    const minRaters = options.minRaters ?? config.hotTakeMinRaters ?? 20;
    const minGap = options.minGap ?? config.hotTakeMinGap ?? 1.5;
    const limit = options.limit ?? 5;
    const isDevMode = isDevUnpublishedMode();

    const query = buildHotTakesQuery(viewerId, {
      minRaters,
      minGap,
      limit,
      isDevMode,
    });

    const res = await db.execute(query);
    const rows = (
      Array.isArray(res)
        ? res
        : Array.isArray((res as { rows?: unknown[] }).rows)
          ? (res as { rows: unknown[] }).rows
          : []
    ) as Array<{
      title_id: string;
      slug: string;
      title: string;
      type: string;
      year: number | null;
      cover_source_url: string | null;
      viewer_verdict: number;
      rounded_community_verdict: number;
    }>;

    return rows.map((r) => ({
      id: r.title_id,
      slug: r.slug,
      title: r.title,
      type: r.type as MediaType,
      year: r.year ?? null,
      coverImageUrl: r.cover_source_url ?? null,
      viewerVerdict: Number(r.viewer_verdict) as 1 | 2 | 3 | 4,
      communityVerdictLabel: formatCommunityVerdictLabel(
        Number(r.rounded_community_verdict)
      ),
    }));
  } catch (err: unknown) {
    const cause = (err as { cause?: unknown })?.cause;
    logger.error("Failed to fetch hot takes for viewer:", cause || err);
    return [];
  }
}
