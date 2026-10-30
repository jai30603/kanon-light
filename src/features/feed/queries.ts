import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, or, desc, sql, inArray } from "drizzle-orm";
import { MediaType } from "@/lib/types";
import { getBatchSocialProof } from "@/features/social-proof/queries";
import type { SocialProofDisplay } from "@/features/social-proof/rules";
import { getAppSetting } from "@/features/admin/settings-query";
import {
  parseGuestFeedPreviewCount,
  DEFAULT_GUEST_FEED_PREVIEW_COUNT,
  shouldShowGuestFeedLock,
  type FeedTab,
  type FeedPostTypeFilter,
  encodeFeedCursor,
  decodeFeedCursor,
} from "./rules";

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
}

/**
 * Legacy cursor helpers re-exported for test backward compatibility.
 * Feed pagination now uses encodeFeedCursor / decodeFeedCursor from rules.ts.
 */
export function encodeCursor(date: Date, id: string): string {
  return encodeFeedCursor("discover", date, id);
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

/**
 * Query the public timeline feed:
 * - Following tab: posts by followed users (status='accepted') + viewer's own posts, pure newest-first (created_at DESC, id DESC).
 * - Discover tab: all visible posts, pure newest-first (created_at DESC, id DESC).
 * - Optional postType filter: 'all' | 'text_post' | 'review' | 'collection'.
 */
export async function getGlobalFeed(options: {
  cursor?: string | null;
  limit?: number;
  viewerId?: string | null;
  feedTab?: FeedTab;
  postType?: FeedPostTypeFilter;
}): Promise<FeedResult> {
  const { viewerId, cursor } = options;
  const feedTab: FeedTab = !viewerId
    ? "discover"
    : options.feedTab || "discover";
  const postType: FeedPostTypeFilter = options.postType || "all";

  let guestPreviewLimit = DEFAULT_GUEST_FEED_PREVIEW_COUNT;
  if (!viewerId) {
    try {
      const settingRes = await getAppSetting<number | { count: number }>(
        "guest_feed_preview_count",
        DEFAULT_GUEST_FEED_PREVIEW_COUNT
      );
      guestPreviewLimit = parseGuestFeedPreviewCount(settingRes.value);
    } catch {
      guestPreviewLimit = DEFAULT_GUEST_FEED_PREVIEW_COUNT;
    }
  }

  const limit = !viewerId
    ? guestPreviewLimit
    : Math.min(Math.max(options.limit || 20, 1), 50);

  // 1. Build visibility conditions according to the Public Timeline rule:
  //    - Public profiles: visible to anyone (logged in or logged out)
  //    - Private profiles: visible only to self and accepted followers
  let visibilityCondition;

  if (!viewerId) {
    // Logged-out viewer sees only posts by public profiles
    visibilityCondition = eq(schema.profiles.isPrivate, false);
  } else {
    // Logged-in viewer sees:
    // (a) Public profiles
    // (b) Own posts
    // (c) Private profiles where viewer is an accepted follower
    visibilityCondition = and(
      or(
        eq(schema.profiles.isPrivate, false),
        eq(schema.posts.userId, viewerId),
        sql`EXISTS (
          SELECT 1 FROM ${schema.follows}
          WHERE ${schema.follows.followingId} = ${schema.posts.userId}
            AND ${schema.follows.followerId} = ${viewerId}
            AND ${schema.follows.status} = 'accepted'
        )`
      ),
      sql`NOT EXISTS (
        SELECT 1 FROM ${schema.blocks}
        WHERE (${schema.blocks.blockerId} = ${viewerId} AND ${schema.blocks.blockedId} = ${schema.posts.userId})
           OR (${schema.blocks.blockerId} = ${schema.posts.userId} AND ${schema.blocks.blockedId} = ${viewerId})
      )`
    );
  }

  // If viewer is a guest and limit is 0, check if any public posts exist for lock panel
  if (!viewerId && limit === 0) {
    const anyPublicPost = await db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
      .where(visibilityCondition)
      .limit(1);

    const hasAnyPosts = anyPublicPost.length > 0;
    return {
      posts: [],
      nextCursor: null,
      hasMore: hasAnyPosts,
      isGuestLocked: hasAnyPosts,
    };
  }

  // 1. Build author condition:
  //    - Following tab: strictly authors the viewer follows with status='accepted', UNION viewer themselves
  //    - Discover tab: all authors
  let authorCondition = undefined;
  if (feedTab === "following" && viewerId) {
    authorCondition = sql`${schema.posts.userId} IN (
      SELECT ${schema.follows.followingId} FROM ${schema.follows}
      WHERE ${schema.follows.followerId} = ${viewerId} AND ${schema.follows.status} = 'accepted'
      UNION
      SELECT ${viewerId}::uuid
    )`;
  }

  // 2. Build postType filter:
  let postTypeCondition = undefined;
  if (postType === "text_post") {
    postTypeCondition = eq(schema.posts.postType, "text_post");
  } else if (postType === "review") {
    postTypeCondition = eq(schema.posts.postType, "review");
  } else if (postType === "collection") {
    postTypeCondition = eq(schema.posts.postType, "collection_share");
  }

  // 3. Build cursor filter if provided (strictly parsed for the active tab)
  const effectiveCursor = viewerId ? cursor : null;
  let cursorCondition = undefined;
  if (effectiveCursor) {
    const parsedCursor = decodeFeedCursor(effectiveCursor, feedTab);
    if (parsedCursor) {
      cursorCondition = sql`(${schema.posts.createdAt}, ${schema.posts.id}) < (${parsedCursor.date.toISOString()}, ${parsedCursor.id}::uuid)`;
    }
  }

  const whereConditions = [visibilityCondition];
  if (authorCondition) {
    whereConditions.push(authorCondition);
  }
  if (postTypeCondition) {
    whereConditions.push(postTypeCondition);
  }
  if (cursorCondition) {
    whereConditions.push(cursorCondition);
  }

  // 4. Fetch posts (+ 1 extra to determine hasMore)
  // Pure newest-first: (created_at DESC, id DESC) with NO tier on either tab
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
    .where(and(...whereConditions))
    .orderBy(desc(schema.posts.createdAt), desc(schema.posts.id))
    .limit(limit + 1);

  const hasMore = rawPosts.length > limit;
  const pagePosts = rawPosts.slice(0, limit);

  if (pagePosts.length === 0) {
    return {
      posts: [],
      nextCursor: null,
      hasMore: false,
    };
  }

  // 4. Batch fetch payload details for posts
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
        titleName: schema.titles.title,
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
          title: schema.titles.title,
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
        title: schema.titles.title,
        type: schema.titles.type,
        year: schema.titles.year,
        coverUrl: schema.titles.coverSourceUrl,
        v1Count: schema.titlesVerdictSummary.v1Count,
        v2Count: schema.titlesVerdictSummary.v2Count,
        v3Count: schema.titlesVerdictSummary.v3Count,
        v4Count: schema.titlesVerdictSummary.v4Count,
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
      const totalCount = t.totalCount ?? v1 + v2 + v3 + v4;

      const avgTier =
        totalCount > 0 ? (v1 * 1 + v2 * 2 + v3 * 3 + v4 * 4) / totalCount : 3;
      const score = Math.max(0, Math.min(10, ((avgTier - 1) / 3) * 10));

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

  const lastPost = pagePosts[pagePosts.length - 1];
  const isGuestLocked = shouldShowGuestFeedLock({
    isGuest: !viewerId,
    hasMorePostsThanLimit: hasMore,
  });

  const nextCursor =
    viewerId && hasMore && lastPost
      ? encodeFeedCursor(feedTab, lastPost.createdAt, lastPost.id)
      : null;

  return {
    posts,
    nextCursor,
    hasMore,
    isGuestLocked,
  };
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
    .where(inArray(schema.posts.id, uniqueIds));

  const foundMap = new Map(rawPosts.map((p) => [p.id, p]));
  for (const id of uniqueIds) {
    if (!foundMap.has(id)) {
      result.set(id, { isAvailable: false });
    }
  }

  if (rawPosts.length === 0) return result;

  const authorIds = Array.from(new Set(rawPosts.map((p) => p.userId)));

  // 2. Batch check blocks between viewer and authors
  const blockRows = await db
    .select()
    .from(schema.blocks)
    .where(
      or(
        and(
          eq(schema.blocks.blockerId, viewerId),
          inArray(schema.blocks.blockedId, authorIds)
        ),
        and(
          inArray(schema.blocks.blockerId, authorIds),
          eq(schema.blocks.blockedId, viewerId)
        )
      )
    );

  const blockedAuthorIds = new Set<string>();
  for (const b of blockRows) {
    if (b.blockerId === viewerId) blockedAuthorIds.add(b.blockedId);
    if (b.blockedId === viewerId) blockedAuthorIds.add(b.blockerId);
  }

  // 3. Batch check follows for private authors
  const privateAuthorIdsToCheck = authorIds.filter(
    (aid) =>
      aid !== viewerId &&
      rawPosts.some((p) => p.userId === aid && p.authorIsPrivate)
  );

  const acceptedFollowingIds = new Set<string>();
  if (privateAuthorIdsToCheck.length > 0) {
    const followRows = await db
      .select({ followingId: schema.follows.followingId })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, viewerId),
          inArray(schema.follows.followingId, privateAuthorIdsToCheck),
          eq(schema.follows.status, "accepted")
        )
      );
    for (const f of followRows) {
      acceptedFollowingIds.add(f.followingId);
    }
  }

  // 4. Partition visible vs restricted
  const visiblePosts: typeof rawPosts = [];
  for (const raw of rawPosts) {
    if (blockedAuthorIds.has(raw.userId)) {
      result.set(raw.id, { isAvailable: false });
      continue;
    }

    if (raw.authorIsPrivate && raw.userId !== viewerId) {
      if (!acceptedFollowingIds.has(raw.userId)) {
        result.set(raw.id, { isAvailable: false });
        continue;
      }
    }

    visiblePosts.push(raw);
  }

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
        titleName: schema.titles.title,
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
              title: schema.titles.title,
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
        title: schema.titles.title,
        type: schema.titles.type,
        year: schema.titles.year,
        coverUrl: schema.titles.coverSourceUrl,
        v1Count: schema.titlesVerdictSummary.v1Count,
        v2Count: schema.titlesVerdictSummary.v2Count,
        v3Count: schema.titlesVerdictSummary.v3Count,
        v4Count: schema.titlesVerdictSummary.v4Count,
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
      const total = t.totalCount ?? v1 + v2 + v3 + v4;

      let score = 0;
      if (total > 0) {
        const weightedSum = v1 * 1 + v2 * 2 + v3 * 3 + v4 * 4;
        const normalized = (weightedSum / total - 1) / 3;
        score = Math.round(normalized * 100) / 10;
      }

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
