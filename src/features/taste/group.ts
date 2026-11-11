import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { and, eq, sql, type SQL } from "drizzle-orm";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import {
  verifyTasteMemberEligibility,
  buildTasteCompareLiveQuery,
  clampLimit,
  type TasteMemberEligibility,
} from "./compare";
import { matchPercent, confidenceBand, type ConfidenceBand } from "./scoring";
import { isTasteTwin } from "./twin";
import type { MediaType } from "@/lib/types";

export interface GroupMemberInfo {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  matchPercent: number | null;
  sharedCount: number;
  confidence: ConfidenceBand | null;
  isTasteTwin: boolean;
  canViewPerTitleVerdicts: boolean;
}

export interface GroupTitleMemberVerdict {
  userId: string;
  username: string;
  verdict: number | null;
  canView: boolean;
}

export interface GroupTitleItem {
  id: string;
  slug: string;
  title: string;
  type: MediaType;
  year: number | null;
  coverImageUrl: string | null;
  minVerdict: number;
  maxVerdict: number;
  spread: number;
  viewerVerdict: number;
  memberVerdicts: GroupTitleMemberVerdict[];
}

export interface TasteGroupData {
  viewer: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
  };
  members: GroupMemberInfo[];
  totalGroupTitles: number;
  agreedTitles: GroupTitleItem[];
  splitTitles: GroupTitleItem[];
  totalAgreedCount: number;
  totalSplitCount: number;
  agreeLimit: number;
  splitLimit: number;
}

export type TasteGroupResult =
  | { status: "off" }
  | { status: "not_found" }
  | {
      status: "invalid_count";
      min: number;
      max: number;
      count: number;
      viewer: {
        id: string;
        username: string;
        displayName: string | null;
        avatarColor: string;
      };
    }
  | { status: "ok"; data: TasteGroupData };

interface RawGroupTitleRow extends Record<string, unknown> {
  title_id: string;
  slug: string;
  title: string;
  type: string;
  year: number | null;
  cover_source_url: string | null;
  min_verdict: number;
  max_verdict: number;
  spread: number;
  member_verdicts: Array<{ userId: string; verdict: number }>;
}

/**
 * Builds the canonical single SQL query for Group Circles.
 * Returns titles that EVERY user in allUserIds rated.
 * Uses index on ratings(user_id, title_id).
 */
export function buildGroupTitlesQuery(
  allUserIds: string[],
  showDevUnpublished: boolean
): SQL {
  const publishCheck = showDevUnpublished
    ? sql`true`
    : sql`t.is_publishable = true`;

  const userIdsArray = sql`ARRAY[${sql.join(
    allUserIds.map((id) => sql`${id}::uuid`),
    sql`, `
  )}]`;

  return sql`
    SELECT
      t.id AS title_id,
      t.slug,
      t.title,
      t.type,
      t.year,
      t.cover_source_url,
      min(r.verdict)::int AS min_verdict,
      max(r.verdict)::int AS max_verdict,
      (max(r.verdict) - min(r.verdict))::int AS spread,
      json_agg(json_build_object('userId', r.user_id, 'verdict', r.verdict)) AS member_verdicts
    FROM ${schema.ratings} r
    INNER JOIN ${schema.titles} t ON t.id = r.title_id
    WHERE r.user_id = ANY(${userIdsArray})
      AND (${publishCheck})
    GROUP BY t.id, t.slug, t.title, t.type, t.year, t.cover_source_url
    HAVING count(DISTINCT r.user_id) = ${allUserIds.length}
    ORDER BY
      (max(r.verdict) - min(r.verdict)) ASC,
      t.source_popularity_rank ASC NULLS LAST,
      t.year DESC NULLS LAST,
      t.id DESC;
  `;
}

/**
 * Normalizes, de-duplicates and validates input usernames for a group circle.
 */
export function normalizeGroupUsernames(
  rawUsernames: string[] | string | undefined,
  viewerUsername: string
): string[] {
  if (!rawUsernames) return [];
  const list = Array.isArray(rawUsernames)
    ? rawUsernames.flatMap((u) => u.split(","))
    : rawUsernames.split(",");

  const cleanViewer = viewerUsername.toLowerCase().trim();
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of list) {
    const clean = raw.toLowerCase().trim();
    if (clean && clean !== cleanViewer && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }

  return result;
}

/**
 * Loads group circles data for an authenticated viewer with a list of member usernames.
 */
export async function getTasteGroupData(
  viewerId: string,
  rawUsernames: string[] | string | undefined,
  options: {
    agreeLimit?: number;
    splitLimit?: number;
    viewerIsAdmin?: boolean;
  } = {}
): Promise<TasteGroupResult> {
  const configRes = await getCachedTasteCircleConfigSetting();
  const config = configRes.value;

  if (!config.enabled || config.groupEnabled === false) {
    return { status: "off" };
  }

  // 1. Fetch viewer profile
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
    return { status: "not_found" };
  }

  // 2. Check viewer rating gate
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
    return { status: "not_found" };
  }

  const viewer = {
    id: viewerProfile.id,
    username: viewerProfile.username,
    displayName: viewerProfile.displayName,
    avatarColor: viewerProfile.avatarColor,
  };

  // 3. Normalize usernames
  const cleanUsernames = normalizeGroupUsernames(
    rawUsernames,
    viewerProfile.username
  );

  const minMembers = 2;
  const maxMembers = config.groupMaxMembers ?? 4;

  if (
    cleanUsernames.length < minMembers ||
    cleanUsernames.length > maxMembers
  ) {
    return {
      status: "invalid_count",
      min: minMembers,
      max: maxMembers,
      count: cleanUsernames.length,
      viewer,
    };
  }

  // 4. Verify eligibility for EVERY member. If ANY fails, fail closed (not_found).
  const viewerIsAdmin = options.viewerIsAdmin ?? viewerProfile.role === "admin";
  const memberEligibilities: TasteMemberEligibility[] = [];

  for (const username of cleanUsernames) {
    const el = await verifyTasteMemberEligibility(viewerId, username, {
      viewerIsAdmin,
    });
    if (!el) {
      return { status: "not_found" };
    }
    memberEligibilities.push(el);
  }

  // 5. Compute viewer-member match % and shared count (never member-vs-member)
  const members: GroupMemberInfo[] = [];

  for (const el of memberEligibilities) {
    const liveQuery = buildTasteCompareLiveQuery(
      viewerId,
      el.targetProfile.id,
      showDevUnpublished
    );

    let rawRows: Array<{ points: number }> = [];
    try {
      const res = await db.execute<{ points: number }>(liveQuery);
      rawRows = Array.isArray(res)
        ? (res as unknown as Array<{ points: number }>)
        : Array.isArray((res as { rows?: unknown[] }).rows)
          ? (res as { rows: Array<{ points: number }> }).rows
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
    const confidence = confidenceBand(sharedCount);
    const twin = isTasteTwin({
      matchPercent: calculatedMatchPercent,
      sharedCount,
      twinEnabled: config.twinEnabled,
      twinMinPercent: config.twinMinPercent,
      twinMinShared: config.twinMinShared,
    });

    members.push({
      id: el.targetProfile.id,
      username: el.targetProfile.username,
      displayName: el.targetProfile.displayName,
      avatarColor: el.targetProfile.avatarColor,
      matchPercent: calculatedMatchPercent,
      sharedCount,
      confidence,
      isTasteTwin: twin,
      canViewPerTitleVerdicts: el.canViewPerTitleVerdicts,
    });
  }

  // 6. ONE SQL query to fetch all publishable titles rated by ALL group members
  const allUserIds = [viewerId, ...members.map((m) => m.id)];
  const groupQuery = buildGroupTitlesQuery(allUserIds, showDevUnpublished);

  let rawGroupRows: RawGroupTitleRow[] = [];
  try {
    const res = await db.execute<RawGroupTitleRow>(groupQuery);
    rawGroupRows = Array.isArray(res)
      ? (res as unknown as RawGroupTitleRow[])
      : Array.isArray((res as { rows?: unknown[] }).rows)
        ? (res as { rows: RawGroupTitleRow[] }).rows
        : [];
  } catch {
    rawGroupRows = [];
  }

  // Map to GroupTitleItem with member verdict visibility rules
  const allTitles: GroupTitleItem[] = rawGroupRows.map((r) => {
    const verdictMap = new Map<string, number>();
    for (const mv of r.member_verdicts || []) {
      verdictMap.set(mv.userId, mv.verdict);
    }

    const viewerVerdict = verdictMap.get(viewerId) ?? 1;

    const memberVerdicts: GroupTitleMemberVerdict[] = members.map((m) => {
      const rawV = verdictMap.get(m.id) ?? null;
      return {
        userId: m.id,
        username: m.username,
        // Library rule: only disclose target verdict if canViewPerTitleVerdicts is true
        verdict: m.canViewPerTitleVerdicts ? rawV : null,
        canView: m.canViewPerTitleVerdicts,
      };
    });

    return {
      id: r.title_id,
      slug: r.slug,
      title: r.title,
      type: r.type as MediaType,
      year: r.year,
      coverImageUrl: r.cover_source_url,
      minVerdict: r.min_verdict,
      maxVerdict: r.max_verdict,
      spread: r.spread,
      viewerVerdict,
      memberVerdicts,
    };
  });

  // "Everyone agrees" = max - min <= 1 (spread <= 1)
  // "Split" = max - min >= 2 (spread >= 2)
  const agreedAll = allTitles.filter((t) => t.spread <= 1);
  const splitAll = allTitles.filter((t) => t.spread >= 2);

  const agreeLimit = clampLimit(options.agreeLimit, 10, 50);
  const splitLimit = clampLimit(options.splitLimit, 10, 50);

  return {
    status: "ok",
    data: {
      viewer,
      members,
      totalGroupTitles: allTitles.length,
      agreedTitles: agreedAll.slice(0, agreeLimit),
      splitTitles: splitAll.slice(0, splitLimit),
      totalAgreedCount: agreedAll.length,
      totalSplitCount: splitAll.length,
      agreeLimit,
      splitLimit,
    },
  };
}
