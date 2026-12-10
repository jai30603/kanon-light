import { displayTitleSql } from "@/features/catalog/display-title";
import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, sql, inArray, type SQL } from "drizzle-orm";
import { MediaType } from "@/lib/types";
import { calculateVerdictScore } from "@/lib/verdict-config";
import { getBatchSocialProof } from "@/features/social-proof/queries";
import type { SocialProofDisplay } from "@/features/social-proof/rules";
import { getAppSetting } from "@/features/admin/settings-query";
import {
  parseGuestFeedPreviewCount,
  DEFAULT_GUEST_FEED_PREVIEW_COUNT,
  type FeedPhase,
  type FeedPostTypeFilter,
  computeFeedCutoff,
  parseFeedUnseenWindowDays,
  encodeFeedCursor,
  decodeFeedCursor,
} from "./rules";
import { buildPostVisibilityCondition } from "./visibility";
import { isValidUuid } from "@/lib/validation/deep-links";

export interface FeedAuthor {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  isPrivate: boolean;
}

export interface ReviewFeedPayload {
  id: string;
  titleId: string;
  titleSlug: string;
  titleName: string;
  titleType: MediaType;
  titleYear: number | null;
  titleCoverUrl?: string | null;
  verdict: number; // 1-4
  body: string;
  containsSpoilers: boolean;
  likeCount: number;
  viewerHasLiked: boolean;
  userId?: string;
  commentCount?: number;
  commentsDisabled?: boolean;
  commentsAdminLocked?: boolean;
}

export interface CollectionFeedItemPreview {
  titleId: string;
  slug: string;
  title: string;
  type: MediaType;
  year: number | null;
  coverUrl?: string | null;
}

export interface CollectionFeedPayload {
  id: string;
  name: string;
  description: string | null;
  itemCount: number;
  itemsPreview: CollectionFeedItemPreview[];
  likeCount: number;
  viewerHasLiked: boolean;
}

export interface BadgeFeedPayload {
  badgeKey: string;
}

export interface VerdictShareFeedPayload {
  titleId: string;
  titleSlug: string;
  titleName: string;
  titleType: MediaType;
  titleYear: number | null;
  titleFormat?: string | null;
  titleCoverUrl?: string | null;
  score: number; // 0-10 rescaled
  totalVotes: number;
  v1Count: number;
  v2Count: number;
  v3Count: number;
  v4Count: number;
  v5Count: number;
  v6Count: number;
  sharerVerdict?: number | null;
  likeCount: number;
  viewerHasLiked: boolean;
}

export interface TextPostFeedPayload {
  id: string;
  body: string;
  likeCount: number;
  viewerHasLiked: boolean;
}

export interface FeedPost {
  id: string;
  postType:
    "review" | "collection_share" | "badge" | "verdict_share" | "text_post";
  createdAt: Date;
  author: FeedAuthor;
  review?: ReviewFeedPayload;
  collection?: CollectionFeedPayload;
  badge?: BadgeFeedPayload;
  verdictShare?: VerdictShareFeedPayload;
  textPost?: TextPostFeedPayload;
  socialProof?: SocialProofDisplay | null;
}

export interface FeedResult {
  posts: FeedPost[];
  nextCursor: string | null;
  hasMore: boolean;
  isGuestLocked?: boolean;
  showCaughtUpDivider?: boolean;
  dividerAfterIndex?: number | null;
}

/**
 * Legacy cursor helpers re-exported for test backward compatibility.
 * Feed pagination now uses encodeFeedCursor / decodeFeedCursor from rules.ts.
 */
export function encodeCursor(date: Date, id: string): string {
  return encodeFeedCursor(0, date, id, new Date());
}

export function decodeCursor(
  cursor: string
): { tier: number; date: Date; id: string } | null {
  const decoded = decodeFeedCursor(cursor);
  if (!decoded) return null;
  return { tier: 0, date: decoded.date, id: decoded.id };
}

/**
 * Checks whether an authenticated user has at least one accepted follow.
 */
export async function hasAcceptedFollows(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: schema.follows.id })
    .from(schema.follows)
    .where(
      and(
        eq(schema.follows.followerId, userId),
        eq(schema.follows.status, "accepted")
      )
    )
    .limit(1);
  return Boolean(row);
}

interface RawPostRow {
  id: string;
  userId: string;
  postType: string;
  reviewId: string | null;
  collectionId: string | null;
  badgeKey: string | null;
  sharedTitleId: string | null;
  body: string | null;
  likeCount: number;
  createdAt: Date;
  authorUsername: string;
  authorDisplayName: string | null;
  authorAvatarColor: string;
  authorIsPrivate: boolean;
}

const rawPostSelectFields = {
  id: schema.posts.id,
  userId: schema.posts.userId,
  postType: schema.posts.postType,
  reviewId: schema.posts.reviewId,
  collectionId: schema.posts.collectionId,
  badgeKey: schema.posts.badgeKey,
  sharedTitleId: schema.posts.sharedTitleId,
  body: schema.posts.body,
  likeCount: schema.posts.likeCount,
  createdAt: schema.posts.createdAt,
  authorUsername: schema.profiles.username,
  authorDisplayName: schema.profiles.displayName,
  authorAvatarColor: schema.profiles.avatarColor,
  authorIsPrivate: schema.profiles.isPrivate,
};

/**
 * Query the public timeline feed:
 * - Logged-in viewers: Two-phase unseen-first ordering:
 *   - Phase 1 (unseen): followed users (status='accepted') + self with created_at > cutoff, (created_at DESC, id DESC).
 *   - Phase 0 (rest): all other visible posts, (created_at DESC, id DESC).
 *   - Mid-page fill: when Phase 1 runs out mid-page, remaining capacity fills from Phase 0 with a divider.
 *   - Admin kill switch (feed_prioritize_following): when false, pure newest-first for everyone.
 * - Guests: strictly pure newest-first, clamped to preview count, cursor ignored.
 */
export async function getGlobalFeed(options: {
  cursor?: string | null;
  limit?: number;
  viewerId?: string | null;
  postType?: FeedPostTypeFilter;
}): Promise<FeedResult> {
  const { viewerId, cursor } = options;
  const postType: FeedPostTypeFilter = options.postType || "all";

  // Build visibility condition via shared helper
  const visibilityCondition = buildPostVisibilityCondition({ viewerId });

  // PostType filter condition
  let postTypeCondition = undefined;
  if (postType === "text_post") {
    postTypeCondition = eq(schema.posts.postType, "text_post");
  } else if (postType === "review") {
    postTypeCondition = eq(schema.posts.postType, "review");
  } else if (postType === "collection") {
    postTypeCondition = eq(schema.posts.postType, "collection_share");
  }

  const queryRaw = async (
    whereConds: (SQL | undefined)[],
    takeLimit: number
  ) => {
    return await db
      .select(rawPostSelectFields)
      .from(schema.posts)
      .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
      .where(and(...whereConds.filter(Boolean)))
      .orderBy(desc(schema.posts.createdAt), desc(schema.posts.id))
      .limit(takeLimit);
  };

  // 1. Guest viewer flow
  if (!viewerId) {
    let guestPreviewLimit = DEFAULT_GUEST_FEED_PREVIEW_COUNT;
    try {
      const settingRes = await getAppSetting<number | { count: number }>(
        "guest_feed_preview_count",
        DEFAULT_GUEST_FEED_PREVIEW_COUNT
      );
      guestPreviewLimit = parseGuestFeedPreviewCount(settingRes.value);
    } catch {
      guestPreviewLimit = DEFAULT_GUEST_FEED_PREVIEW_COUNT;
    }

    if (guestPreviewLimit === 0) {
      const anyPost = await db
        .select({ id: schema.posts.id })
        .from(schema.posts)
        .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
        .where(visibilityCondition)
        .limit(1);
      const hasAny = anyPost.length > 0;
      return {
        posts: [],
        nextCursor: null,
        hasMore: false,
        isGuestLocked: hasAny,
        showCaughtUpDivider: false,
        dividerAfterIndex: null,
      };
    }

    const whereConds = [visibilityCondition];
    if (postTypeCondition) whereConds.push(postTypeCondition);

    const rawPosts = await queryRaw(whereConds, guestPreviewLimit + 1);
    const hasMore = rawPosts.length > guestPreviewLimit;
    const pagePosts = rawPosts.slice(0, guestPreviewLimit);
    const hydrated = await hydrateRawFeedPosts(pagePosts, null);

    return {
      posts: hydrated,
      nextCursor: null,
      hasMore: false,
      isGuestLocked: hasMore,
      showCaughtUpDivider: false,
      dividerAfterIndex: null,
    };
  }

  // 2. Logged-in viewer flow
  const limit = Math.min(Math.max(options.limit || 20, 1), 50);

  // Read admin settings
  const prioritizeSetting = await getAppSetting<{ enabled: boolean }>(
    "feed_prioritize_following",
    { enabled: true }
  );
  const unseenWindowSetting = await getAppSetting<number | { days: number }>(
    "feed_unseen_window_days",
    3
  );
  const windowDays = parseFeedUnseenWindowDays(unseenWindowSetting.value);

  // If prioritize_following is disabled: pure newest-first for everyone
  if (!prioritizeSetting.value.enabled) {
    const whereConds = [visibilityCondition];
    if (postTypeCondition) whereConds.push(postTypeCondition);
    if (cursor) {
      const parsed = decodeFeedCursor(cursor);
      if (parsed) {
        whereConds.push(
          sql`(${schema.posts.createdAt}, ${schema.posts.id}) < (${parsed.date.toISOString()}, ${parsed.id}::uuid)`
        );
      }
    }
    const rawPosts = await queryRaw(whereConds, limit + 1);
    const hasMore = rawPosts.length > limit;
    const pagePosts = rawPosts.slice(0, limit);
    const hydrated = await hydrateRawFeedPosts(pagePosts, viewerId);
    const lastPost = pagePosts[pagePosts.length - 1];
    const cutoff = computeFeedCutoff({ windowDays, now: new Date() });
    const nextCursor =
      hasMore && lastPost
        ? encodeFeedCursor(0, lastPost.createdAt, lastPost.id, cutoff)
        : null;

    return {
      posts: hydrated,
      nextCursor,
      hasMore,
      isGuestLocked: false,
      showCaughtUpDivider: false,
      dividerAfterIndex: null,
    };
  }

  // Two-Phase Unseen-First Ordering
  const cursorData = cursor ? decodeFeedCursor(cursor) : null;
  let cutoff: Date;
  let currentPhase: FeedPhase;

  if (cursorData) {
    cutoff = cursorData.cutoff;
    currentPhase = cursorData.phase;
  } else {
    // Page 1: resolve cutoff on server
    const [viewerProfile] = await db
      .select({ feedSeenAt: schema.profiles.feedSeenAt })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, viewerId))
      .limit(1);

    cutoff = computeFeedCutoff({
      feedSeenAt: viewerProfile?.feedSeenAt,
      windowDays,
      now: new Date(),
    });
    currentPhase = 1;
  }

  const hasFollows = await hasAcceptedFollows(viewerId);

  // Author set condition for followed + self:
  const authorSetCondition = sql`${schema.posts.userId} IN (
    SELECT ${schema.follows.followingId} FROM ${schema.follows}
    WHERE ${schema.follows.followerId} = ${viewerId} AND ${schema.follows.status} = 'accepted'
    UNION
    SELECT ${viewerId}::uuid
  )`;

  let pagePosts: RawPostRow[] = [];
  let nextCursor: string | null = null;
  let hasMore = false;
  let showCaughtUpDivider = false;
  let dividerAfterIndex: number | null = null;

  if (currentPhase === 1) {
    // Phase 1 (unseen): author in (following UNION viewer) AND created_at > cutoff
    const phase1Conds = [
      visibilityCondition,
      authorSetCondition,
      sql`${schema.posts.createdAt} > ${cutoff.toISOString()}`,
    ];
    if (postTypeCondition) phase1Conds.push(postTypeCondition);
    if (cursorData && cursorData.phase === 1) {
      phase1Conds.push(
        sql`(${schema.posts.createdAt}, ${schema.posts.id}) < (${cursorData.date.toISOString()}, ${cursorData.id}::uuid)`
      );
    }

    const phase1Rows = await queryRaw(phase1Conds, limit + 1);

    if (phase1Rows.length > limit) {
      // Phase 1 has more posts than this page
      hasMore = true;
      pagePosts = phase1Rows.slice(0, limit);
      const last = pagePosts[pagePosts.length - 1];
      nextCursor = encodeFeedCursor(1, last.createdAt, last.id, cutoff);
      showCaughtUpDivider = false;
      dividerAfterIndex = null;
    } else {
      // Phase 1 is exhausted on this page!
      const phase1Posts = phase1Rows;
      const phase1Count = phase1Posts.length;

      // Divider logic: shown when viewer follows someone or had unseen posts
      if (hasFollows || phase1Count > 0) {
        showCaughtUpDivider = true;
        dividerAfterIndex = phase1Count > 0 ? phase1Count - 1 : -1;
      }

      const needed = limit - phase1Count;
      if (needed > 0) {
        // Query Phase 0 starting from beginning
        const phase0Conds = [
          visibilityCondition,
          sql`NOT (
            ${schema.posts.userId} IN (
              SELECT ${schema.follows.followingId} FROM ${schema.follows}
              WHERE ${schema.follows.followerId} = ${viewerId} AND ${schema.follows.status} = 'accepted'
              UNION
              SELECT ${viewerId}::uuid
            )
            AND ${schema.posts.createdAt} > ${cutoff.toISOString()}
          )`,
        ];
        if (postTypeCondition) phase0Conds.push(postTypeCondition);

        const phase0Rows = await queryRaw(phase0Conds, needed + 1);

        if (phase0Rows.length > needed) {
          hasMore = true;
          const pagePhase0 = phase0Rows.slice(0, needed);
          pagePosts = [...phase1Posts, ...pagePhase0];
          const last = pagePosts[pagePosts.length - 1];
          nextCursor = encodeFeedCursor(0, last.createdAt, last.id, cutoff);
        } else {
          hasMore = false;
          pagePosts = [...phase1Posts, ...phase0Rows];
          nextCursor = null;
        }
      } else {
        // needed === 0 (phase 1 had exactly limit rows)
        pagePosts = phase1Posts;
        const phase0Check = await db
          .select({ id: schema.posts.id })
          .from(schema.posts)
          .innerJoin(
            schema.profiles,
            eq(schema.posts.userId, schema.profiles.id)
          )
          .where(
            and(
              visibilityCondition,
              sql`NOT (
                ${schema.posts.userId} IN (
                  SELECT ${schema.follows.followingId} FROM ${schema.follows}
                  WHERE ${schema.follows.followerId} = ${viewerId} AND ${schema.follows.status} = 'accepted'
                  UNION
                  SELECT ${viewerId}::uuid
                )
                AND ${schema.posts.createdAt} > ${cutoff.toISOString()}
              )`,
              postTypeCondition
            )
          )
          .limit(1);

        if (phase0Check.length > 0) {
          hasMore = true;
          nextCursor = encodeFeedCursor(
            0,
            "top",
            "00000000-0000-0000-0000-000000000000",
            cutoff
          );
        } else {
          hasMore = false;
          nextCursor = null;
        }
      }
    }
  } else {
    // currentPhase === 0: Phase 1 is already finished!
    showCaughtUpDivider = false;
    dividerAfterIndex = null;

    const phase0Conds = [
      visibilityCondition,
      sql`NOT (
        ${schema.posts.userId} IN (
          SELECT ${schema.follows.followingId} FROM ${schema.follows}
          WHERE ${schema.follows.followerId} = ${viewerId} AND ${schema.follows.status} = 'accepted'
          UNION
          SELECT ${viewerId}::uuid
        )
        AND ${schema.posts.createdAt} > ${cutoff.toISOString()}
      )`,
    ];
    if (postTypeCondition) phase0Conds.push(postTypeCondition);
    if (cursorData && !cursorData.isTop) {
      phase0Conds.push(
        sql`(${schema.posts.createdAt}, ${schema.posts.id}) < (${cursorData.date.toISOString()}, ${cursorData.id}::uuid)`
      );
    }

    const phase0Rows = await queryRaw(phase0Conds, limit + 1);

    if (phase0Rows.length > limit) {
      hasMore = true;
      pagePosts = phase0Rows.slice(0, limit);
      const last = pagePosts[pagePosts.length - 1];
      nextCursor = encodeFeedCursor(0, last.createdAt, last.id, cutoff);
    } else {
      hasMore = false;
      pagePosts = phase0Rows;
      nextCursor = null;
    }
  }

  const hydrated = await hydrateRawFeedPosts(pagePosts, viewerId);

  return {
    posts: hydrated,
    nextCursor,
    hasMore,
    isGuestLocked: false,
    showCaughtUpDivider,
    dividerAfterIndex,
  };
}

async function hydrateRawFeedPosts(
  pagePosts: RawPostRow[],
  viewerId?: string | null
): Promise<FeedPost[]> {
  if (pagePosts.length === 0) return [];
  const reviewIds = pagePosts
    .filter((p) => p.postType === "review" && p.reviewId)
    .map((p) => p.reviewId as string);

  const collectionIds = pagePosts
    .filter((p) => p.postType === "collection_share" && p.collectionId)
    .map((p) => p.collectionId as string);

  const verdictShareTitleIds = pagePosts
    .filter((p) => p.postType === "verdict_share" && p.sharedTitleId)
    .map((p) => p.sharedTitleId as string);

  const nonReviewPostIds = pagePosts
    .filter((p) => p.postType !== "review")
    .map((p) => p.id);

  // If viewer is logged in, batch fetch user post_likes for non-review posts
  let userPostLikes = new Set<string>();
  if (viewerId && nonReviewPostIds.length > 0) {
    const postLikesRows = await db
      .select({ postId: schema.postLikes.postId })
      .from(schema.postLikes)
      .where(
        and(
          eq(schema.postLikes.userId, viewerId),
          inArray(schema.postLikes.postId, nonReviewPostIds)
        )
      );
    userPostLikes = new Set(postLikesRows.map((l) => l.postId));
  }

  const reviewMap = new Map<string, ReviewFeedPayload>();
  const collectionMap = new Map<
    string,
    {
      id: string;
      name: string;
      description: string | null;
      itemCount: number;
      itemsPreview: CollectionFeedItemPreview[];
    }
  >();
  const verdictShareMap = new Map<
    string,
    {
      titleId: string;
      titleSlug: string;
      titleName: string;
      titleType: MediaType;
      titleYear: number | null;
      titleCoverUrl?: string | null;
      score: number;
      totalVotes: number;
      v1Count: number;
      v2Count: number;
      v3Count: number;
      v4Count: number;
      v5Count: number;
      v6Count: number;
    }
  >();

  if (reviewIds.length > 0) {
    const reviewRows = await db
      .select({
        id: schema.reviews.id,
        userId: schema.reviews.userId,
        titleId: schema.reviews.titleId,
        verdict: schema.reviews.verdict,
        body: schema.reviews.body,
        containsSpoilers: schema.reviews.containsSpoilers,
        likeCount: schema.reviews.likeCount,
        commentCount: schema.reviews.commentCount,
        commentsDisabled: schema.reviews.commentsDisabled,
        commentsAdminLocked: schema.reviews.commentsAdminLocked,
        titleSlug: schema.titles.slug,
        titleName: displayTitleSql(),
        titleType: schema.titles.type,
        titleYear: schema.titles.year,
        titleCoverUrl: schema.titles.coverSourceUrl,
      })
      .from(schema.reviews)
      .innerJoin(schema.titles, eq(schema.reviews.titleId, schema.titles.id))
      .where(inArray(schema.reviews.id, reviewIds));

    let userReviewLikes = new Set<string>();
    if (viewerId) {
      const likes = await db
        .select({ reviewId: schema.reviewLikes.reviewId })
        .from(schema.reviewLikes)
        .where(
          and(
            eq(schema.reviewLikes.userId, viewerId),
            inArray(schema.reviewLikes.reviewId, reviewIds)
          )
        );
      userReviewLikes = new Set(likes.map((l) => l.reviewId));
    }

    for (const r of reviewRows) {
      reviewMap.set(r.id, {
        id: r.id,
        userId: r.userId,
        titleId: r.titleId,
        titleSlug: r.titleSlug,
        titleName: r.titleName,
        titleType: r.titleType as MediaType,
        titleYear: r.titleYear,
        titleCoverUrl: r.titleCoverUrl,
        verdict: r.verdict,
        body: r.body,
        containsSpoilers: r.containsSpoilers,
        likeCount: r.likeCount,
        viewerHasLiked: userReviewLikes.has(r.id),
        commentCount: r.commentCount ?? 0,
        commentsDisabled: r.commentsDisabled ?? false,
        commentsAdminLocked: r.commentsAdminLocked ?? false,
      });
    }
  }

  if (collectionIds.length > 0) {
    const [collectionRows, allItems, countRows] = await Promise.all([
      db
        .select({
          id: schema.collections.id,
          name: schema.collections.name,
          description: schema.collections.description,
        })
        .from(schema.collections)
        .where(inArray(schema.collections.id, collectionIds)),
      db
        .select({
          collectionId: schema.collectionItems.collectionId,
          titleId: schema.collectionItems.titleId,
          slug: schema.titles.slug,
          title: displayTitleSql(),
          type: schema.titles.type,
          year: schema.titles.year,
          coverUrl: schema.titles.coverSourceUrl,
        })
        .from(schema.collectionItems)
        .innerJoin(
          schema.titles,
          eq(schema.collectionItems.titleId, schema.titles.id)
        )
        .where(inArray(schema.collectionItems.collectionId, collectionIds))
        .orderBy(schema.collectionItems.position),
      db
        .select({
          collectionId: schema.collectionItems.collectionId,
          count: sql<number>`count(*)`,
        })
        .from(schema.collectionItems)
        .where(inArray(schema.collectionItems.collectionId, collectionIds))
        .groupBy(schema.collectionItems.collectionId),
    ]);

    const countMap = new Map<string, number>();
    for (const c of countRows) {
      countMap.set(c.collectionId, Number(c.count || 0));
    }

    const itemsMap = new Map<string, CollectionFeedItemPreview[]>();
    for (const item of allItems) {
      const list = itemsMap.get(item.collectionId) ?? [];
      if (list.length < 5) {
        list.push({
          titleId: item.titleId,
          slug: item.slug,
          title: item.title,
          type: item.type as MediaType,
          year: item.year,
          coverUrl: item.coverUrl,
        });
        itemsMap.set(item.collectionId, list);
      }
    }

    for (const col of collectionRows) {
      collectionMap.set(col.id, {
        id: col.id,
        name: col.name,
        description: col.description,
        itemCount: countMap.get(col.id) ?? 0,
        itemsPreview: itemsMap.get(col.id) ?? [],
      });
    }
  }

  if (verdictShareTitleIds.length > 0) {
    const titleRows = await db
      .select({
        id: schema.titles.id,
        slug: schema.titles.slug,
        title: displayTitleSql(),
        type: schema.titles.type,
        year: schema.titles.year,
        coverUrl: schema.titles.coverSourceUrl,
        v1Count: schema.titlesVerdictSummary.v1Count,
        v2Count: schema.titlesVerdictSummary.v2Count,
        v3Count: schema.titlesVerdictSummary.v3Count,
        v4Count: schema.titlesVerdictSummary.v4Count,
        v5Count: schema.titlesVerdictSummary.v5Count,
        v6Count: schema.titlesVerdictSummary.v6Count,
        totalCount: schema.titlesVerdictSummary.totalCount,
      })
      .from(schema.titles)
      .leftJoin(
        schema.titlesVerdictSummary,
        eq(schema.titles.id, schema.titlesVerdictSummary.titleId)
      )
      .where(inArray(schema.titles.id, verdictShareTitleIds));

    for (const t of titleRows) {
      const v1 = t.v1Count ?? 0;
      const v2 = t.v2Count ?? 0;
      const v3 = t.v3Count ?? 0;
      const v4 = t.v4Count ?? 0;
      const v5 = t.v5Count ?? 0;
      const v6 = t.v6Count ?? 0;
      const totalCount = t.totalCount ?? v1 + v2 + v3 + v4 + v5 + v6;

      const score = calculateVerdictScore({
        1: v1,
        2: v2,
        3: v3,
        4: v4,
        5: v5,
        6: v6,
      });

      verdictShareMap.set(t.id, {
        titleId: t.id,
        titleSlug: t.slug,
        titleName: t.title,
        titleType: t.type as MediaType,
        titleYear: t.year,
        titleCoverUrl: t.coverUrl,
        score,
        totalVotes: totalCount,
        v1Count: v1,
        v2Count: v2,
        v3Count: v3,
        v4Count: v4,
        v5Count: v5,
        v6Count: v6,
      });
    }
  }

  // 5. Assemble final feed posts
  const posts: FeedPost[] = [];

  for (const raw of pagePosts) {
    const author: FeedAuthor = {
      id: raw.userId,
      username: raw.authorUsername,
      displayName: raw.authorDisplayName,
      avatarColor: raw.authorAvatarColor,
      isPrivate: raw.authorIsPrivate,
    };

    if (raw.postType === "review" && raw.reviewId) {
      const reviewPayload = reviewMap.get(raw.reviewId);
      if (!reviewPayload) continue; // Skip if review was deleted
      posts.push({
        id: raw.id,
        postType: "review",
        createdAt: raw.createdAt,
        author,
        review: reviewPayload,
      });
    } else if (raw.postType === "collection_share" && raw.collectionId) {
      const collectionPayload = collectionMap.get(raw.collectionId);
      if (!collectionPayload) continue; // Skip if collection was deleted
      posts.push({
        id: raw.id,
        postType: "collection_share",
        createdAt: raw.createdAt,
        author,
        collection: {
          ...collectionPayload,
          likeCount: raw.likeCount,
          viewerHasLiked: userPostLikes.has(raw.id),
        },
      });
    } else if (raw.postType === "badge" && raw.badgeKey) {
      posts.push({
        id: raw.id,
        postType: "badge",
        createdAt: raw.createdAt,
        author,
        badge: { badgeKey: raw.badgeKey },
      });
    } else if (raw.postType === "verdict_share" && raw.sharedTitleId) {
      const verdictPayload = verdictShareMap.get(raw.sharedTitleId);
      if (!verdictPayload) continue;
      posts.push({
        id: raw.id,
        postType: "verdict_share",
        createdAt: raw.createdAt,
        author,
        verdictShare: {
          ...verdictPayload,
          likeCount: raw.likeCount,
          viewerHasLiked: userPostLikes.has(raw.id),
        },
      });
    } else if (raw.postType === "text_post" && raw.body) {
      posts.push({
        id: raw.id,
        postType: "text_post",
        createdAt: raw.createdAt,
        author,
        textPost: {
          id: raw.id,
          body: raw.body,
          likeCount: raw.likeCount,
          viewerHasLiked: userPostLikes.has(raw.id),
        },
      });
    }
  }

  // 6. Batch resolve social proof for feed posts if viewer is authenticated
  if (viewerId && posts.length > 0) {
    const reviewIdsForProof = posts
      .filter((p) => p.postType === "review" && p.review?.id)
      .map((p) => p.review!.id);
    const postIdsForProof = posts
      .filter((p) => p.postType !== "review")
      .map((p) => p.id);

    const [reviewProofMap, postProofMap] = await Promise.all([
      reviewIdsForProof.length > 0
        ? getBatchSocialProof({
            surface: "review_likes",
            targetIds: reviewIdsForProof,
            viewerId,
            verb: "Liked",
          })
        : Promise.resolve({} as Record<string, SocialProofDisplay>),
      postIdsForProof.length > 0
        ? getBatchSocialProof({
            surface: "post_likes",
            targetIds: postIdsForProof,
            viewerId,
            verb: "Liked",
          })
        : Promise.resolve({} as Record<string, SocialProofDisplay>),
    ]);

    for (const post of posts) {
      if (post.postType === "review" && post.review) {
        post.socialProof = reviewProofMap[post.review.id] || null;
      } else {
        post.socialProof = postProofMap[post.id] || null;
      }
    }
  }

  return posts;
}

export interface PostVisibilityResult {
  isAvailable: boolean;
  post?: FeedPost;
}

/**
 * Fetches and hydrates posts by ID with strict recipient visibility gating:
 * - Active block between viewer and post author hides the post (isAvailable: false)
 * - Private author hides the post from non-followers (isAvailable: false)
 * - Visible posts are fully hydrated as FeedPost
 */
export async function getPostsByIds(
  postIds: string[],
  viewerId: string
): Promise<Map<string, PostVisibilityResult>> {
  const result = new Map<string, PostVisibilityResult>();
  if (!postIds || postIds.length === 0) return result;

  const uniqueIds = Array.from(new Set(postIds.filter(Boolean)));
  if (uniqueIds.length === 0) return result;

  // 1. Fetch raw posts with author profile info
  const rawPosts = await db
    .select({
      id: schema.posts.id,
      userId: schema.posts.userId,
      postType: schema.posts.postType,
      reviewId: schema.posts.reviewId,
      collectionId: schema.posts.collectionId,
      badgeKey: schema.posts.badgeKey,
      sharedTitleId: schema.posts.sharedTitleId,
      body: schema.posts.body,
      likeCount: schema.posts.likeCount,
      createdAt: schema.posts.createdAt,
      authorUsername: schema.profiles.username,
      authorDisplayName: schema.profiles.displayName,
      authorAvatarColor: schema.profiles.avatarColor,
      authorIsPrivate: schema.profiles.isPrivate,
    })
    .from(schema.posts)
    .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
    .where(
      and(
        inArray(schema.posts.id, uniqueIds),
        buildPostVisibilityCondition({ viewerId })
      )
    );

  const foundMap = new Map(rawPosts.map((p) => [p.id, p]));
  for (const id of uniqueIds) {
    if (!foundMap.has(id)) {
      result.set(id, { isAvailable: false });
    }
  }

  if (rawPosts.length === 0) return result;

  const visiblePosts = rawPosts;

  if (visiblePosts.length === 0) return result;

  // 5. Hydrate payload for visible posts
  const reviewIds = visiblePosts
    .filter((p) => p.postType === "review" && p.reviewId)
    .map((p) => p.reviewId as string);

  const collectionIds = visiblePosts
    .filter((p) => p.postType === "collection_share" && p.collectionId)
    .map((p) => p.collectionId as string);

  const verdictShareTitleIds = visiblePosts
    .filter((p) => p.postType === "verdict_share" && p.sharedTitleId)
    .map((p) => p.sharedTitleId as string);

  const nonReviewPostIds = visiblePosts
    .filter((p) => p.postType !== "review")
    .map((p) => p.id);

  let userPostLikes = new Set<string>();
  if (viewerId && nonReviewPostIds.length > 0) {
    const postLikesRows = await db
      .select({ postId: schema.postLikes.postId })
      .from(schema.postLikes)
      .where(
        and(
          eq(schema.postLikes.userId, viewerId),
          inArray(schema.postLikes.postId, nonReviewPostIds)
        )
      );
    userPostLikes = new Set(postLikesRows.map((l) => l.postId));
  }

  const reviewMap = new Map<string, ReviewFeedPayload>();
  const collectionMap = new Map<
    string,
    {
      id: string;
      name: string;
      description: string | null;
      itemCount: number;
      itemsPreview: CollectionFeedItemPreview[];
    }
  >();
  const verdictShareMap = new Map<
    string,
    {
      titleId: string;
      titleSlug: string;
      titleName: string;
      titleType: MediaType;
      titleYear: number | null;
      titleCoverUrl?: string | null;
      score: number;
      totalVotes: number;
      v1Count: number;
      v2Count: number;
      v3Count: number;
      v4Count: number;
      v5Count: number;
      v6Count: number;
    }
  >();

  if (reviewIds.length > 0) {
    const reviewRows = await db
      .select({
        id: schema.reviews.id,
        titleId: schema.reviews.titleId,
        verdict: schema.reviews.verdict,
        body: schema.reviews.body,
        containsSpoilers: schema.reviews.containsSpoilers,
        likeCount: schema.reviews.likeCount,
        titleSlug: schema.titles.slug,
        titleName: displayTitleSql(),
        titleType: schema.titles.type,
        titleYear: schema.titles.year,
        titleCoverUrl: schema.titles.coverSourceUrl,
      })
      .from(schema.reviews)
      .innerJoin(schema.titles, eq(schema.reviews.titleId, schema.titles.id))
      .where(inArray(schema.reviews.id, reviewIds));

    let userReviewLikes = new Set<string>();
    if (viewerId) {
      const likes = await db
        .select({ reviewId: schema.reviewLikes.reviewId })
        .from(schema.reviewLikes)
        .where(
          and(
            eq(schema.reviewLikes.userId, viewerId),
            inArray(schema.reviewLikes.reviewId, reviewIds)
          )
        );
      userReviewLikes = new Set(likes.map((l) => l.reviewId));
    }

    for (const r of reviewRows) {
      reviewMap.set(r.id, {
        id: r.id,
        titleId: r.titleId,
        titleSlug: r.titleSlug,
        titleName: r.titleName,
        titleType: r.titleType as MediaType,
        titleYear: r.titleYear,
        titleCoverUrl: r.titleCoverUrl,
        verdict: r.verdict,
        body: r.body,
        containsSpoilers: r.containsSpoilers,
        likeCount: r.likeCount,
        viewerHasLiked: userReviewLikes.has(r.id),
      });
    }
  }

  if (collectionIds.length > 0) {
    const collectionRows = await db
      .select({
        id: schema.collections.id,
        name: schema.collections.name,
        description: schema.collections.description,
      })
      .from(schema.collections)
      .where(inArray(schema.collections.id, collectionIds));

    await Promise.all(
      collectionRows.map(async (col) => {
        const [items, totalCountRes] = await Promise.all([
          db
            .select({
              titleId: schema.collectionItems.titleId,
              slug: schema.titles.slug,
              title: displayTitleSql(),
              type: schema.titles.type,
              year: schema.titles.year,
              coverUrl: schema.titles.coverSourceUrl,
            })
            .from(schema.collectionItems)
            .innerJoin(
              schema.titles,
              eq(schema.collectionItems.titleId, schema.titles.id)
            )
            .where(eq(schema.collectionItems.collectionId, col.id))
            .orderBy(schema.collectionItems.position)
            .limit(5),
          db
            .select({ count: sql<number>`count(*)` })
            .from(schema.collectionItems)
            .where(eq(schema.collectionItems.collectionId, col.id)),
        ]);

        collectionMap.set(col.id, {
          id: col.id,
          name: col.name,
          description: col.description,
          itemCount: Number(totalCountRes[0]?.count || 0),
          itemsPreview: items.map((i) => ({
            titleId: i.titleId,
            slug: i.slug,
            title: i.title,
            type: i.type as MediaType,
            year: i.year,
            coverUrl: i.coverUrl,
          })),
        });
      })
    );
  }

  if (verdictShareTitleIds.length > 0) {
    const titleRows = await db
      .select({
        id: schema.titles.id,
        slug: schema.titles.slug,
        title: displayTitleSql(),
        type: schema.titles.type,
        year: schema.titles.year,
        coverUrl: schema.titles.coverSourceUrl,
        v1Count: schema.titlesVerdictSummary.v1Count,
        v2Count: schema.titlesVerdictSummary.v2Count,
        v3Count: schema.titlesVerdictSummary.v3Count,
        v4Count: schema.titlesVerdictSummary.v4Count,
        v5Count: schema.titlesVerdictSummary.v5Count,
        v6Count: schema.titlesVerdictSummary.v6Count,
        totalCount: schema.titlesVerdictSummary.totalCount,
      })
      .from(schema.titles)
      .leftJoin(
        schema.titlesVerdictSummary,
        eq(schema.titles.id, schema.titlesVerdictSummary.titleId)
      )
      .where(inArray(schema.titles.id, verdictShareTitleIds));

    for (const t of titleRows) {
      const v1 = t.v1Count ?? 0;
      const v2 = t.v2Count ?? 0;
      const v3 = t.v3Count ?? 0;
      const v4 = t.v4Count ?? 0;
      const v5 = t.v5Count ?? 0;
      const v6 = t.v6Count ?? 0;
      const total = t.totalCount ?? v1 + v2 + v3 + v4 + v5 + v6;

      const score =
        total > 0
          ? Math.round(
              calculateVerdictScore({
                1: v1,
                2: v2,
                3: v3,
                4: v4,
                5: v5,
                6: v6,
              }) * 10
            ) / 10
          : 0;

      verdictShareMap.set(t.id, {
        titleId: t.id,
        titleSlug: t.slug,
        titleName: t.title,
        titleType: t.type as MediaType,
        titleYear: t.year,
        titleCoverUrl: t.coverUrl,
        score,
        totalVotes: total,
        v1Count: v1,
        v2Count: v2,
        v3Count: v3,
        v4Count: v4,
        v5Count: v5,
        v6Count: v6,
      });
    }
  }

  for (const raw of visiblePosts) {
    const author: FeedAuthor = {
      id: raw.userId,
      username: raw.authorUsername,
      displayName: raw.authorDisplayName,
      avatarColor: raw.authorAvatarColor,
      isPrivate: raw.authorIsPrivate,
    };

    let post: FeedPost | null = null;
    if (raw.postType === "review" && raw.reviewId) {
      const reviewPayload = reviewMap.get(raw.reviewId);
      if (reviewPayload) {
        post = {
          id: raw.id,
          postType: "review",
          createdAt: raw.createdAt,
          author,
          review: reviewPayload,
        };
      }
    } else if (raw.postType === "collection_share" && raw.collectionId) {
      const collectionPayload = collectionMap.get(raw.collectionId);
      if (collectionPayload) {
        post = {
          id: raw.id,
          postType: "collection_share",
          createdAt: raw.createdAt,
          author,
          collection: {
            ...collectionPayload,
            likeCount: raw.likeCount,
            viewerHasLiked: userPostLikes.has(raw.id),
          },
        };
      }
    } else if (raw.postType === "badge" && raw.badgeKey) {
      post = {
        id: raw.id,
        postType: "badge",
        createdAt: raw.createdAt,
        author,
        badge: { badgeKey: raw.badgeKey },
      };
    } else if (raw.postType === "verdict_share" && raw.sharedTitleId) {
      const verdictPayload = verdictShareMap.get(raw.sharedTitleId);
      if (verdictPayload) {
        post = {
          id: raw.id,
          postType: "verdict_share",
          createdAt: raw.createdAt,
          author,
          verdictShare: {
            ...verdictPayload,
            likeCount: raw.likeCount,
            viewerHasLiked: userPostLikes.has(raw.id),
          },
        };
      }
    } else if (raw.postType === "text_post" && raw.body) {
      post = {
        id: raw.id,
        postType: "text_post",
        createdAt: raw.createdAt,
        author,
        textPost: {
          id: raw.id,
          body: raw.body,
          likeCount: raw.likeCount,
          viewerHasLiked: userPostLikes.has(raw.id),
        },
      };
    }

    if (post) {
      result.set(raw.id, { isAvailable: true, post });
    } else {
      result.set(raw.id, { isAvailable: false });
    }
  }

  return result;
}

export interface PostPermalinkData {
  post: FeedPost;
  rawBody: string | null;
  createdAt: Date;
  author: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string | null;
    isPrivate: boolean;
    isSuspended: boolean;
    searchIndexingOptOut: boolean;
  };
  sharedTitle?: {
    id: string;
    slug: string;
    name: string;
    isPublishable: boolean;
  } | null;
  review?: {
    isSpoiler: boolean;
    titleIsPublishable: boolean;
  } | null;
  collection?: {
    id: string;
    name: string;
    isPublic: boolean;
    directoryUnlisted: boolean;
    adminHiddenFromDirectory: boolean;
  } | null;
}

/**
 * Loads a single post for the public standalone permalink page (/post/[id]).
 * Enforces canonical post visibility via buildPostVisibilityCondition.
 * Hidden, deleted, suspended, blocked, private, or unpublishable title cases
 * return null (leading to a leak-free 404).
 */
export async function getPostByIdForPermalink(
  postId: string,
  options: { viewerId?: string | null; viewerIsAdmin?: boolean } = {}
): Promise<PostPermalinkData | null> {
  if (!isValidUuid(postId)) {
    return null;
  }
  const { viewerId = null, viewerIsAdmin = false } = options;

  const visibilityCondition = viewerIsAdmin
    ? sql`true`
    : buildPostVisibilityCondition({ viewerId });

  const [rawPost] = await db
    .select(rawPostSelectFields)
    .from(schema.posts)
    .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
    .where(and(eq(schema.posts.id, postId), visibilityCondition))
    .limit(1);

  if (!rawPost) {
    return null;
  }

  // Hydrate feed post payload
  const hydratedPosts = await hydrateRawFeedPosts([rawPost], viewerId);
  if (hydratedPosts.length === 0) {
    return null;
  }
  const post = hydratedPosts[0];

  // Fetch full author flags for indexability check
  const [author] = await db
    .select({
      id: schema.profiles.id,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      isPrivate: schema.profiles.isPrivate,
      isSuspended: schema.profiles.isSuspended,
      searchIndexingOptOut: schema.profiles.searchIndexingOptOut,
    })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, rawPost.userId))
    .limit(1);

  if (!author) {
    return null;
  }

  let sharedTitle: {
    id: string;
    slug: string;
    name: string;
    isPublishable: boolean;
  } | null = null;
  if (rawPost.sharedTitleId) {
    const [t] = await db
      .select({
        id: schema.titles.id,
        slug: schema.titles.slug,
        title: displayTitleSql(),
        titleEnglish: schema.titles.titleEnglish,
        isPublishable: schema.titles.isPublishable,
      })
      .from(schema.titles)
      .where(eq(schema.titles.id, rawPost.sharedTitleId))
      .limit(1);

    if (t) {
      if (!viewerIsAdmin && !t.isPublishable) {
        return null;
      }
      sharedTitle = {
        id: t.id,
        slug: t.slug,
        name: t.titleEnglish || t.title || "Untitled",
        isPublishable: t.isPublishable,
      };
    }
  }

  let review: { isSpoiler: boolean; titleIsPublishable: boolean } | null = null;
  if (rawPost.reviewId) {
    const [r] = await db
      .select({
        isSpoiler: schema.reviews.containsSpoilers,
        titleIsPublishable: schema.titles.isPublishable,
      })
      .from(schema.reviews)
      .innerJoin(schema.titles, eq(schema.reviews.titleId, schema.titles.id))
      .where(eq(schema.reviews.id, rawPost.reviewId))
      .limit(1);

    if (r) {
      if (!viewerIsAdmin && !r.titleIsPublishable) {
        return null;
      }
      review = r;
    }
  }

  let collection: {
    id: string;
    name: string;
    isPublic: boolean;
    directoryUnlisted: boolean;
    adminHiddenFromDirectory: boolean;
  } | null = null;
  if (rawPost.collectionId) {
    const [c] = await db
      .select({
        id: schema.collections.id,
        name: schema.collections.name,
        isPublic: schema.collections.isPublic,
        directoryUnlisted: schema.collections.directoryUnlisted,
        adminHiddenFromDirectory: schema.collections.adminHiddenFromDirectory,
      })
      .from(schema.collections)
      .where(eq(schema.collections.id, rawPost.collectionId))
      .limit(1);

    if (c) {
      collection = c;
    }
  }

  return {
    post,
    rawBody: rawPost.body,
    createdAt: rawPost.createdAt,
    author,
    sharedTitle,
    review,
    collection,
  };
}
