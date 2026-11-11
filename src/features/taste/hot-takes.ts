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
 * 3. Community raters exclude the viewer (r.user_id != viewerId).
 * 4. Aligned with title-page aggregates: all ratings on the viewer's rated titles
 *    are included; deleted users are cascaded/excluded by foreign key.
 * 5. Minimum other rater threshold enforced (count(r.id) >= minRaters).
 * 6. Minimum disagreement gap enforced (abs(vr.verdict - avg(r.verdict)) >= minGap).
 * 7. Results capped (default 5). SCALE NOTE: The query aggregates every rating
 *    on the viewer's rated titles prior to grouping and having; it is NOT bounded
 *    by LIMIT during aggregation and is a scale-benchmark item.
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

  return sql`
    SELECT
      t.id AS title_id,
      t.slug,
      t.title,
      t.type,
      t.year,
      t.cover_image_url,
      vr.verdict AS viewer_verdict,
      round(avg(r.verdict)::numeric, 0)::int AS rounded_community_verdict,
      abs(vr.verdict - avg(r.verdict))::float AS gap
    FROM ${schema.ratings} vr
    INNER JOIN ${schema.titles} t ON t.id = vr.title_id
    INNER JOIN ${schema.ratings} r ON r.title_id = vr.title_id AND r.user_id != ${viewerId}::uuid
    WHERE vr.user_id = ${viewerId}::uuid
      AND (${publishCheck})
    GROUP BY t.id, t.slug, t.title, t.type, t.year, t.cover_image_url, vr.verdict
    HAVING count(r.id) >= ${options.minRaters}
       AND abs(vr.verdict - avg(r.verdict)) >= ${options.minGap}
    ORDER BY abs(vr.verdict - avg(r.verdict)) DESC, t.id ASC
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
      cover_image_url: string | null;
      viewer_verdict: number;
      rounded_community_verdict: number;
    }>;

    return rows.map((r) => ({
      id: r.title_id,
      slug: r.slug,
      title: r.title,
      type: r.type as MediaType,
      year: r.year ?? null,
      coverImageUrl: r.cover_image_url ?? null,
      viewerVerdict: Number(r.viewer_verdict) as 1 | 2 | 3 | 4,
      communityVerdictLabel: formatCommunityVerdictLabel(
        Number(r.rounded_community_verdict)
      ),
    }));
  } catch (err) {
    logger.error("Failed to fetch hot takes for viewer:", err);
    return [];
  }
}
