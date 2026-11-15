import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { asc, eq, sql } from "drizzle-orm";
import { buildTitlePublishableCheck } from "@/features/collections/visibility";
import { getCachedBadgesConfigSetting } from "@/features/admin/settings-query";
import {
  BADGE_DEFINITIONS,
  type BadgeKey,
  type BadgeIconName,
  type BadgeCategory,
} from "./definitions";
import type { BadgeStats } from "./rules";

export interface UserBadgeView {
  key: BadgeKey;
  name: string;
  description: string;
  icon: BadgeIconName;
  category: BadgeCategory;
  earnedAt: Date;
  featuredPosition: number | null;
}

function parseDateOrNull(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  if (typeof val === "string") {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/**
 * Single-pass SQL query to calculate all badge qualification stats for a user.
 * Avoids multiple round-trips and eliminates CTE cross-product scoping issues.
 * Never queries auth.users directly. Returns null if the user's profile is not found.
 */
export async function getBadgeStats(
  userId: string
): Promise<BadgeStats | null> {
  const publishableCondition = buildTitlePublishableCheck("t");

  const query = sql`
    WITH user_profile AS (
      SELECT
        p.created_at,
        p.is_suspended
      FROM public.profiles p
      WHERE p.id = ${userId}
    ),
    user_ratings AS (
      SELECT
        MIN(r.created_at) AS first_rating_at
      FROM public.ratings r
      WHERE r.user_id = ${userId}
    ),
    qualifying_reviews AS (
      SELECT
        r.created_at,
        row_number() OVER (ORDER BY r.created_at ASC) AS rn
      FROM public.reviews r
      WHERE r.user_id = ${userId}
        AND char_length(btrim(r.body)) >= 120
    ),
    user_reviews_agg AS (
      SELECT
        COUNT(*)::int AS qualifying_review_count,
        MIN(CASE WHEN rn = 1 THEN created_at END) AS review_1_at,
        MIN(CASE WHEN rn = 10 THEN created_at END) AS review_10_at
      FROM qualifying_reviews
    ),
    approved_news AS (
      SELECT
        COALESCE(n.published_at, n.created_at) AS event_at,
        row_number() OVER (ORDER BY COALESCE(n.published_at, n.created_at) ASC) AS rn
      FROM public.news_items n
      WHERE n.submitted_by = ${userId}
        AND n.status = 'approved'
    ),
    user_news_agg AS (
      SELECT
        COUNT(*)::int AS approved_news_count,
        MIN(CASE WHEN rn = 1 THEN event_at END) AS news_1_at,
        MIN(CASE WHEN rn = 5 THEN event_at END) AS news_5_at
      FROM approved_news
    ),
    collection_ranked_items AS (
      SELECT
        ci.collection_id,
        ci.added_at,
        row_number() OVER (PARTITION BY ci.collection_id ORDER BY ci.added_at ASC) AS rn
      FROM public.collections c
      JOIN public.collection_items ci ON ci.collection_id = c.id
      JOIN public.titles t ON t.id = ci.title_id AND ${publishableCondition}
      WHERE c.user_id = ${userId}
        AND c.is_public = true
    ),
    user_collections_agg AS (
      SELECT
        MIN(added_at) AS public_collection_5_at
      FROM collection_ranked_items
      WHERE rn = 5
    )
    SELECT
      p.created_at AS profile_created_at,
      p.is_suspended,
      ur.first_rating_at,
      COALESCE(ura.qualifying_review_count, 0) AS qualifying_review_count,
      ura.review_1_at,
      ura.review_10_at,
      COALESCE(una.approved_news_count, 0) AS approved_news_count,
      una.news_1_at,
      una.news_5_at,
      uca.public_collection_5_at
    FROM user_profile p
    LEFT JOIN user_ratings ur ON true
    LEFT JOIN user_reviews_agg ura ON true
    LEFT JOIN user_news_agg una ON true
    LEFT JOIN user_collections_agg uca ON true;
  `;

  interface RawRow extends Record<string, unknown> {
    profile_created_at: unknown;
    is_suspended: boolean;
    first_rating_at: unknown;
    qualifying_review_count: number;
    review_1_at: unknown;
    review_10_at: unknown;
    approved_news_count: number;
    news_1_at: unknown;
    news_5_at: unknown;
    public_collection_5_at: unknown;
  }

  const result = await db.execute<RawRow>(query);
  const rows =
    (result as unknown as { rows: RawRow[] }).rows ??
    (result as unknown as RawRow[]);
  if (!rows || rows.length === 0) {
    return null;
  }

  const row = rows[0];
  const profileCreatedAt = parseDateOrNull(row.profile_created_at);
  if (!profileCreatedAt) {
    return null;
  }

  return {
    profileCreatedAt,
    isSuspended: Boolean(row.is_suspended),
    firstRatingAt: parseDateOrNull(row.first_rating_at),
    qualifyingReviewCount: Number(row.qualifying_review_count ?? 0),
    review1At: parseDateOrNull(row.review_1_at),
    review10At: parseDateOrNull(row.review_10_at),
    approvedNewsCount: Number(row.approved_news_count ?? 0),
    news1At: parseDateOrNull(row.news_1_at),
    news5At: parseDateOrNull(row.news_5_at),
    publicCollection5At: parseDateOrNull(row.public_collection_5_at),
  };
}

/**
 * Loads a user's earned badges joined with code definitions.
 * Filters out any disabled badge keys from app settings.
 * Returns empty array if the badges feature is globally disabled.
 * Never exposes awarded_at or rule_version to the client.
 */
export async function getUserBadges(userId: string): Promise<UserBadgeView[]> {
  const configRes = await getCachedBadgesConfigSetting();
  if (!configRes.success || !configRes.value.enabled) {
    return [];
  }

  const rows = await db
    .select({
      badgeKey: schema.userBadges.badgeKey,
      earnedAt: schema.userBadges.earnedAt,
      featuredPosition: schema.userBadges.featuredPosition,
    })
    .from(schema.userBadges)
    .where(eq(schema.userBadges.userId, userId))
    .orderBy(asc(schema.userBadges.earnedAt));

  const disabledSet = new Set(configRes.value.disabledKeys);
  const views: UserBadgeView[] = [];

  for (const row of rows) {
    if (disabledSet.has(row.badgeKey as BadgeKey)) {
      continue;
    }
    const def = BADGE_DEFINITIONS[row.badgeKey as BadgeKey];
    if (!def) {
      continue;
    }
    views.push({
      key: def.key,
      name: def.name,
      description: def.description,
      icon: def.icon,
      category: def.category,
      earnedAt: row.earnedAt,
      featuredPosition: row.featuredPosition,
    });
  }

  return views;
}

/**
 * Loads a user's featured badges (max 3), sorted by featuredPosition ASC.
 * Strictly respects global enablement and disabled keys.
 */
export async function getFeaturedBadges(
  userId: string
): Promise<UserBadgeView[]> {
  const allBadges = await getUserBadges(userId);
  return allBadges
    .filter(
      (b) => b.featuredPosition !== null && b.featuredPosition !== undefined
    )
    .sort((a, b) => (a.featuredPosition ?? 0) - (b.featuredPosition ?? 0))
    .slice(0, 3);
}
