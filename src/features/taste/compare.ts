import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { and, eq, or, sql, inArray, type SQL } from "drizzle-orm";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import {
  matchPercent,
  confidenceBand,
  isAgreement,
  type ConfidenceBand,
} from "./scoring";
import { generateSharedTasteSummary } from "./summary";
import { isTasteTwin } from "./twin";
import type { MediaType } from "@/lib/types";
import type { TasteCircleConfig } from "@/lib/validation/settings";

export interface CompareTitleItem {
  id: string;
  slug: string;
  title: string;
  type: MediaType;
  year: number | null;
  format: string | null;
  coverImageUrl: string | null;
  viewerVerdict: number;
  targetVerdict: number;
  points: number;
  genres?: string[];
}

export interface TasteCompareData {
  viewer: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
  };
  target: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
    isPrivate: boolean;
  };
  sharedCount: number;
  matchPercent: number | null;
  confidence: ConfidenceBand | null;
  typeBreakdown: Array<{
    type: MediaType;
    sharedCount: number;
    matchPercent: number;
  }>;
  canViewPerTitleVerdicts: boolean;
  agreedTitles: CompareTitleItem[];
  differedTitles: CompareTitleItem[];
  totalAgreedCount: number;
  totalDifferedCount: number;
  agreeLimit: number;
  differLimit: number;
  minShared: number;
  summary: string | null;
  summaryEnabled: boolean;
  shareEnabled: boolean;
  isTasteTwin: boolean;
}

export interface GetTasteCompareOptions {
  agreeLimit?: number;
  differLimit?: number;
  viewerIsAdmin?: boolean;
  allowPerTitleVerdicts?: boolean;
  summaryOnly?: boolean;
}

/**
 * Clamps user-provided list limits safely between min (10) and max (50).
 */
export function clampLimit(val: unknown, defaultVal = 10, maxVal = 50): number {
  const num =
    typeof val === "string"
      ? parseInt(val, 10)
      : typeof val === "number"
        ? val
        : defaultVal;
  if (isNaN(num) || num < defaultVal) return defaultVal;
  if (num > maxVal) return maxVal;
  return num;
}

/**
 * Pure evaluation for per-title library verdict visibility.
 * Follows the existing library rule:
 * - Public target profile: library verdicts visible to all.
 * - Private target profile: library verdicts visible to owner, accepted followers, or admins.
 */
export function canViewTargetLibraryVerdicts(params: {
  targetIsPrivate: boolean;
  isAcceptedFollower: boolean;
  isOwner?: boolean;
  viewerIsAdmin?: boolean;
}): boolean {
  if (!params.targetIsPrivate) return true;
  if (params.isOwner) return true;
  if (params.isAcceptedFollower) return true;
  if (params.viewerIsAdmin) return true;
  return false;
}

/**
 * Builds the single live SQL query joining ratings of two users on publishable titles.
 * Uses index on ratings(user_id, title_id). Zero cache dependency.
 */
export function buildTasteCompareLiveQuery(
  viewerId: string,
  targetId: string,
  showDevUnpublished: boolean
): SQL {
  const publishCheck = showDevUnpublished
    ? sql`true`
    : sql`t.is_publishable = true`;

  return sql`
    SELECT
      t.id AS title_id,
      t.slug,
      t.title,
      t.type,
      t.year,
      t.format,
      t.cover_source_url,
      r_viewer.verdict AS viewer_verdict,
      r_target.verdict AS target_verdict,
      (5 - abs(r_viewer.verdict - r_target.verdict))::int AS points
    FROM ${schema.ratings} r_viewer
    INNER JOIN ${schema.ratings} r_target
      ON r_target.title_id = r_viewer.title_id
      AND r_target.user_id = ${targetId}::uuid
    INNER JOIN ${schema.titles} t
      ON t.id = r_viewer.title_id
    WHERE r_viewer.user_id = ${viewerId}::uuid
      AND (${publishCheck})
    ORDER BY
      (5 - abs(r_viewer.verdict - r_target.verdict)) DESC,
      t.source_popularity_rank ASC NULLS LAST,
      t.year DESC NULLS LAST,
      t.id DESC
  `;
}

type LiveCompareRow = {
  title_id: string;
  slug: string;
  title: string;
  type: string;
  year: number | null;
  format: string | null;
  cover_source_url: string | null;
  viewer_verdict: number;
  target_verdict: number;
  points: number;
};

export interface TasteMemberEligibility {
  viewerProfile: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
    role: string;
  };
  targetProfile: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
    isPrivate: boolean;
  };
  canViewPerTitleVerdicts: boolean;
  isAcceptedFollower: boolean;
  config: TasteCircleConfig;
  showDevUnpublished: boolean;
}

/**
 * Validates full eligibility between a viewer and a target member.
 * Shared across /taste/compare/[username] and /taste/group.
 * Returns null if any eligibility or visibility check fails.
 */
export async function verifyTasteMemberEligibility(
  viewerId: string,
  targetUsername: string,
  options: {
    viewerIsAdmin?: boolean;
    allowPerTitleVerdicts?: boolean;
  } = {}
): Promise<TasteMemberEligibility | null> {
  const cleanUsername = targetUsername.toLowerCase().trim();
  if (!cleanUsername) return null;

  // 1. Check global admin kill-switch
  const configRes = await getCachedTasteCircleConfigSetting();
  const config = configRes.value;
  if (!config.enabled) {
    return null;
  }

  // 2. Fetch viewer profile flags
  const [viewerProfile] = await db
    .select({
      id: schema.profiles.id,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      isSuspended: schema.profiles.isSuspended,
      tasteCircleOptOut: schema.profiles.tasteCircleOptOut,
      role: schema.profiles.role,
    })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, viewerId))
    .limit(1);

  if (
    !viewerProfile ||
    viewerProfile.isSuspended ||
    viewerProfile.tasteCircleOptOut
  ) {
    return null;
  }

  const viewerIsAdmin = options.viewerIsAdmin ?? viewerProfile.role === "admin";

  // 3. Rating gate check for viewer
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
  if (ratedCount < config.gateRatings) {
    return null;
  }

  // 4. Fetch target profile
  const [targetProfile] = await db
    .select({
      id: schema.profiles.id,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      isSuspended: schema.profiles.isSuspended,
      isPrivate: schema.profiles.isPrivate,
      tasteCircleOptOut: schema.profiles.tasteCircleOptOut,
    })
    .from(schema.profiles)
    .where(eq(sql`lower(${schema.profiles.username})`, cleanUsername))
    .limit(1);

  if (!targetProfile) {
    return null;
  }

  // Rule: Cannot compare with oneself
  if (targetProfile.id === viewerId) {
    return null;
  }

  // Rule: Suspended target cannot be compared
  if (targetProfile.isSuspended) {
    return null;
  }

  // Rule: Opted-out target cannot be compared
  if (targetProfile.tasteCircleOptOut) {
    return null;
  }

  // Rule: Symmetric block check
  const blockRows = await db
    .select({ blockerId: schema.blocks.blockerId })
    .from(schema.blocks)
    .where(
      or(
        and(
          eq(schema.blocks.blockerId, viewerId),
          eq(schema.blocks.blockedId, targetProfile.id)
        ),
        and(
          eq(schema.blocks.blockerId, targetProfile.id),
          eq(schema.blocks.blockedId, viewerId)
        )
      )
    )
    .limit(1);

  if (blockRows.length > 0) {
    return null;
  }

  // Rule: Private account rule: must be accepted follower (unless admin)
  let isAcceptedFollower = false;
  if (targetProfile.isPrivate) {
    const followRows = await db
      .select({ status: schema.follows.status })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, viewerId),
          eq(schema.follows.followingId, targetProfile.id),
          eq(schema.follows.status, "accepted")
        )
      )
      .limit(1);

    isAcceptedFollower = followRows.length > 0;
  }

  if (targetProfile.isPrivate && !isAcceptedFollower && !viewerIsAdmin) {
    return null;
  }

  // Library visibility rule for per-title rows
  const canViewPerTitleVerdicts =
    options.allowPerTitleVerdicts !== undefined
      ? options.allowPerTitleVerdicts
      : canViewTargetLibraryVerdicts({
          targetIsPrivate: targetProfile.isPrivate,
          isAcceptedFollower,
          viewerIsAdmin,
        });

  return {
    viewerProfile,
    targetProfile,
    canViewPerTitleVerdicts,
    isAcceptedFollower,
    config,
    showDevUnpublished,
  };
}

/**
 * Loads comparison data between an authenticated viewer and a target user.
 * Returns null if any eligibility or visibility check fails (signals 404).
 */
export async function getTasteCompareData(
  viewerId: string,
  targetUsername: string,
  options: GetTasteCompareOptions = {}
): Promise<TasteCompareData | null> {
  const eligibility = await verifyTasteMemberEligibility(
    viewerId,
    targetUsername,
    options
  );
  if (!eligibility) return null;

  const {
    viewerProfile,
    targetProfile,
    canViewPerTitleVerdicts,
    config,
    showDevUnpublished,
  } = eligibility;

  // 5. ONE live SQL query on ratings
  const query = buildTasteCompareLiveQuery(
    viewerId,
    targetProfile.id,
    showDevUnpublished
  );

  let rawRows: LiveCompareRow[] = [];
  try {
    const res = await db.execute<LiveCompareRow>(query);
    rawRows = Array.isArray(res)
      ? (res as unknown as LiveCompareRow[])
      : Array.isArray((res as { rows?: unknown[] }).rows)
        ? (res as { rows: LiveCompareRow[] }).rows
        : [];
  } catch {
    rawRows = [];
  }

  const sharedCount = rawRows.length;
  const totalPoints = rawRows.reduce((acc, r) => acc + Number(r.points), 0);
  const calculatedMatchPercent = matchPercent(
    totalPoints,
    sharedCount,
    config.minShared
  );
  const calculatedConfidence = confidenceBand(sharedCount, config.minShared);

  const isTwin = isTasteTwin({
    matchPercent: calculatedMatchPercent,
    sharedCount,
    twinEnabled: config.twinEnabled ?? true,
    twinMinPercent: config.twinMinPercent ?? 85,
    twinMinShared: config.twinMinShared ?? 25,
  });

  if (options.summaryOnly) {
    return {
      viewer: {
        id: viewerProfile.id,
        username: viewerProfile.username,
        displayName: viewerProfile.displayName,
        avatarColor: viewerProfile.avatarColor,
      },
      target: {
        id: targetProfile.id,
        username: targetProfile.username,
        displayName: targetProfile.displayName,
        avatarColor: targetProfile.avatarColor,
        isPrivate: targetProfile.isPrivate,
      },
      sharedCount,
      matchPercent: calculatedMatchPercent,
      confidence: calculatedConfidence,
      typeBreakdown: [],
      canViewPerTitleVerdicts: false,
      agreedTitles: [],
      differedTitles: [],
      totalAgreedCount: 0,
      totalDifferedCount: 0,
      agreeLimit: 10,
      differLimit: 10,
      minShared: config.minShared,
      summary: null,
      summaryEnabled: config.summaryEnabled ?? true,
      shareEnabled: config.shareEnabled ?? true,
      isTasteTwin: isTwin,
    };
  }

  // Fetch genre mappings for shared titles
  const titleIds = rawRows.map((r) => r.title_id);
  const titleGenresMap = new Map<string, string[]>();

  if (titleIds.length > 0) {
    try {
      const genreRows = await db
        .select({
          titleId: schema.titleGenres.titleId,
          genreName: schema.genres.name,
        })
        .from(schema.titleGenres)
        .innerJoin(
          schema.genres,
          eq(schema.titleGenres.genreId, schema.genres.id)
        )
        .where(inArray(schema.titleGenres.titleId, titleIds));

      for (const gr of genreRows) {
        const list = titleGenresMap.get(gr.titleId) || [];
        list.push(gr.genreName);
        titleGenresMap.set(gr.titleId, list);
      }
    } catch {
      // Graceful fallback if genre table lookup fails
    }
  }

  // Per-type breakdown
  const typeMap = new Map<MediaType, LiveCompareRow[]>();
  for (const row of rawRows) {
    const mType = row.type as MediaType;
    const list = typeMap.get(mType) || [];
    list.push(row);
    typeMap.set(mType, list);
  }

  const typeBreakdown: Array<{
    type: MediaType;
    sharedCount: number;
    matchPercent: number;
  }> = [];

  for (const [mType, tRows] of typeMap.entries()) {
    if (tRows.length >= config.minTypeShared) {
      const tPts = tRows.reduce((acc, r) => acc + Number(r.points), 0);
      const tPct = matchPercent(tPts, tRows.length, config.minTypeShared);
      if (tPct !== null) {
        typeBreakdown.push({
          type: mType,
          sharedCount: tRows.length,
          matchPercent: tPct,
        });
      }
    }
  }
  typeBreakdown.sort((a, b) => b.sharedCount - a.sharedCount);

  // Map to structured title objects with attached genres
  const mappedTitles: CompareTitleItem[] = rawRows.map((r) => ({
    id: r.title_id,
    slug: r.slug,
    title: r.title,
    type: r.type as MediaType,
    year: r.year,
    format: r.format,
    coverImageUrl: r.cover_source_url,
    viewerVerdict: Number(r.viewer_verdict),
    targetVerdict: Number(r.target_verdict),
    points: Number(r.points),
    genres: titleGenresMap.get(r.title_id) || [],
  }));

  const agreeLimit = clampLimit(options.agreeLimit, 10, 50);
  const differLimit = clampLimit(options.differLimit, 10, 50);

  // Agree: within one tier. Differ: two or more tiers apart. The two lists
  // split the shared titles, so no title appears in both.
  const allAgreed = canViewPerTitleVerdicts
    ? mappedTitles
        .filter((r) => isAgreement(r.viewerVerdict, r.targetVerdict))
        .sort((a, b) => b.points - a.points || (b.year ?? 0) - (a.year ?? 0))
    : [];

  const allDiffered = canViewPerTitleVerdicts
    ? mappedTitles
        .filter((r) => !isAgreement(r.viewerVerdict, r.targetVerdict))
        .sort((a, b) => a.points - b.points || (b.year ?? 0) - (a.year ?? 0))
    : [];

  const isBelowMinimum =
    sharedCount < config.minShared || calculatedMatchPercent === null;

  const summary =
    config.summaryEnabled !== false &&
    canViewPerTitleVerdicts &&
    !isBelowMinimum
      ? generateSharedTasteSummary(mappedTitles)
      : null;

  return {
    viewer: {
      id: viewerProfile.id,
      username: viewerProfile.username,
      displayName: viewerProfile.displayName,
      avatarColor: viewerProfile.avatarColor,
    },
    target: {
      id: targetProfile.id,
      username: targetProfile.username,
      displayName: targetProfile.displayName,
      avatarColor: targetProfile.avatarColor,
      isPrivate: targetProfile.isPrivate,
    },
    sharedCount,
    matchPercent: calculatedMatchPercent,
    confidence: calculatedConfidence,
    typeBreakdown,
    canViewPerTitleVerdicts,
    agreedTitles: allAgreed.slice(0, agreeLimit),
    differedTitles: allDiffered.slice(0, differLimit),
    totalAgreedCount: allAgreed.length,
    totalDifferedCount: allDiffered.length,
    agreeLimit,
    differLimit,
    minShared: config.minShared,
    summary,
    summaryEnabled: config.summaryEnabled ?? true,
    shareEnabled: config.shareEnabled ?? true,
    isTasteTwin: isTwin,
  };
}

export interface TasteMatchChipResult {
  matchPercent: number;
  isTasteTwin: boolean;
}

/**
 * Quick evaluation of match percentage and twin status for user profile taste chip.
 * Returns null if not eligible or if shared count is below minimum.
 */
export async function getTasteMatchChip(
  viewerId: string,
  targetUsername: string,
  options: { viewerIsAdmin?: boolean } = {}
): Promise<TasteMatchChipResult | null> {
  const data = await getTasteCompareData(viewerId, targetUsername, {
    viewerIsAdmin: options.viewerIsAdmin,
    summaryOnly: true,
  });
  if (!data || data.matchPercent === null) return null;
  return {
    matchPercent: data.matchPercent,
    isTasteTwin: data.isTasteTwin,
  };
}
