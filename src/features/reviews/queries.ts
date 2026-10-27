import "server-only";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import type { Review, MediaType } from "@/lib/types";
import type { VerdictLevel } from "@/lib/verdict-config";

export interface TitleReviewsResult {
  items: Array<Review & { isLikedByViewer?: boolean }>;
  totalCount: number;
}

export function formatUserInitials(
  name?: string | null,
  username?: string
): string {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  return (username || "U").slice(0, 2).toUpperCase();
}

function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export async function getTitleReviews(
  titleId: string,
  options: {
    sort?: "likes" | "recent";
    limit?: number;
    viewerUserId?: string;
  } = {}
): Promise<TitleReviewsResult> {
  const sort = options.sort ?? "likes";
  const limit = Math.min(options.limit ?? 20, 50);

  // 1. Fetch title info
  const [title] = await db
    .select({
      id: schema.titles.id,
      slug: schema.titles.slug,
      title: schema.titles.title,
      titleEnglish: schema.titles.titleEnglish,
      type: schema.titles.type,
    })
    .from(schema.titles)
    .where(eq(schema.titles.id, titleId))
    .limit(1);

  if (!title) {
    return { items: [], totalCount: 0 };
  }

  // 2. Query reviews with author profiles
  const conditions = [
    eq(schema.reviews.titleId, titleId),
    options.viewerUserId
      ? sql`(${schema.profiles.isPrivate} = false OR ${schema.profiles.id} = ${options.viewerUserId} OR EXISTS (
          SELECT 1 FROM ${schema.follows}
          WHERE ${schema.follows.followingId} = ${schema.profiles.id}
            AND ${schema.follows.followerId} = ${options.viewerUserId}
            AND ${schema.follows.status} = 'accepted'
        ))`
      : eq(schema.profiles.isPrivate, false),
    ...(options.viewerUserId
      ? [
          sql`NOT EXISTS (
            SELECT 1 FROM ${schema.blocks}
            WHERE (${schema.blocks.blockerId} = ${options.viewerUserId} AND ${schema.blocks.blockedId} = ${schema.profiles.id})
               OR (${schema.blocks.blockerId} = ${schema.profiles.id} AND ${schema.blocks.blockedId} = ${options.viewerUserId})
          )`,
        ]
      : []),
  ];

  const orderBy =
    sort === "likes"
      ? [desc(schema.reviews.likeCount), desc(schema.reviews.createdAt)]
      : [desc(schema.reviews.createdAt)];

  const rows = await db
    .select({
      review: schema.reviews,
      profile: schema.profiles,
    })
    .from(schema.reviews)
    .innerJoin(schema.profiles, eq(schema.reviews.userId, schema.profiles.id))
    .where(and(...conditions))
    .orderBy(...orderBy)
    .limit(limit);

  if (rows.length === 0) {
    return { items: [], totalCount: 0 };
  }

  // 3. Check viewer likes if authenticated
  let viewerLikesSet = new Set<string>();
  if (options.viewerUserId) {
    const reviewIds = rows.map((r) => r.review.id);
    const likeRows = await db
      .select({ reviewId: schema.reviewLikes.reviewId })
      .from(schema.reviewLikes)
      .where(
        and(
          eq(schema.reviewLikes.userId, options.viewerUserId),
          inArray(schema.reviewLikes.reviewId, reviewIds)
        )
      );
    viewerLikesSet = new Set(likeRows.map((l) => l.reviewId));
  }

  const items: Array<Review & { isLikedByViewer?: boolean }> = rows.map(
    (r) => ({
      id: r.review.id,
      userId: r.review.userId,
      titleSlug: title.slug,
      titleName: title.titleEnglish || title.title,
      titleType: title.type as MediaType,
      username: r.profile.username,
      displayName: r.profile.displayName || r.profile.username,
      userInitials: formatUserInitials(
        r.profile.displayName,
        r.profile.username
      ),
      userColor: r.profile.avatarColor || "text-primary",
      verdict: r.review.verdict as VerdictLevel,
      content: r.review.body,
      isSpoiler: r.review.containsSpoilers,
      createdAt: timeAgo(r.review.createdAt),
      likes: r.review.likeCount,
      replies: r.review.commentCount ?? 0,
      commentCount: r.review.commentCount ?? 0,
      commentsDisabled: r.review.commentsDisabled ?? false,
      commentsAdminLocked: r.review.commentsAdminLocked ?? false,
      isLikedByViewer: viewerLikesSet.has(r.review.id),
    })
  );

  return {
    items,
    totalCount: items.length,
  };
}

export async function getUserReviews(
  username: string,
  viewerUserId?: string,
  options: {
    verdict?: VerdictLevel;
    limit?: number;
  } = {}
): Promise<{
  reviews: Review[];
  isPrivate: boolean;
  totalCount: number;
}> {
  // 1. Fetch profile to check privacy
  const [profile] = await db
    .select()
    .from(schema.profiles)
    .where(eq(schema.profiles.username, username.toLowerCase()))
    .limit(1);

  if (!profile) {
    return { reviews: [], isPrivate: false, totalCount: 0 };
  }

  const isOwner = Boolean(viewerUserId && viewerUserId === profile.id);

  let isAcceptedFollower = false;
  if (viewerUserId && !isOwner) {
    const followRecord = await db
      .select({ status: schema.follows.status })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, viewerUserId),
          eq(schema.follows.followingId, profile.id),
          eq(schema.follows.status, "accepted")
        )
      )
      .limit(1);
    isAcceptedFollower = followRecord.length > 0;
  }

  if (profile.isPrivate && !isOwner && !isAcceptedFollower) {
    return { reviews: [], isPrivate: true, totalCount: 0 };
  }

  const conditions = [eq(schema.reviews.userId, profile.id)];
  if (options.verdict) {
    conditions.push(eq(schema.reviews.verdict, options.verdict));
  }

  const rows = await db
    .select({
      review: schema.reviews,
      title: schema.titles,
    })
    .from(schema.reviews)
    .innerJoin(schema.titles, eq(schema.reviews.titleId, schema.titles.id))
    .where(and(...conditions))
    .orderBy(desc(schema.reviews.createdAt))
    .limit(options.limit ?? 50);

  const reviews: Review[] = rows.map((r) => ({
    id: r.review.id,
    userId: r.review.userId,
    titleSlug: r.title.slug,
    titleName: r.title.titleEnglish || r.title.title,
    titleType: r.title.type as MediaType,
    username: profile.username,
    displayName: profile.displayName || profile.username,
    userInitials: formatUserInitials(profile.displayName, profile.username),
    userColor: profile.avatarColor || "text-primary",
    verdict: r.review.verdict as VerdictLevel,
    content: r.review.body,
    isSpoiler: r.review.containsSpoilers,
    createdAt: timeAgo(r.review.createdAt),
    likes: r.review.likeCount,
    replies: r.review.commentCount ?? 0,
    commentCount: r.review.commentCount ?? 0,
    commentsDisabled: r.review.commentsDisabled ?? false,
    commentsAdminLocked: r.review.commentsAdminLocked ?? false,
  }));

  return {
    reviews,
    isPrivate: profile.isPrivate,
    totalCount: reviews.length,
  };
}

/**
 * Fetch a single review by ID with identical visibility and block checks
 * as getTitleReviews. Used for targeted notification deep links.
 */
export async function getSingleTitleReview(
  reviewId: string,
  options: { viewerUserId?: string } = {}
): Promise<(Review & { isLikedByViewer?: boolean }) | null> {
  const conditions = [
    eq(schema.reviews.id, reviewId),
    options.viewerUserId
      ? sql`(${schema.profiles.isPrivate} = false OR ${schema.profiles.id} = ${options.viewerUserId} OR EXISTS (
          SELECT 1 FROM ${schema.follows}
          WHERE ${schema.follows.followingId} = ${schema.profiles.id}
            AND ${schema.follows.followerId} = ${options.viewerUserId}
            AND ${schema.follows.status} = 'accepted'
        ))`
      : eq(schema.profiles.isPrivate, false),
    ...(options.viewerUserId
      ? [
          sql`NOT EXISTS (
            SELECT 1 FROM ${schema.blocks}
            WHERE (${schema.blocks.blockerId} = ${options.viewerUserId} AND ${schema.blocks.blockedId} = ${schema.profiles.id})
               OR (${schema.blocks.blockerId} = ${schema.profiles.id} AND ${schema.blocks.blockedId} = ${options.viewerUserId})
          )`,
        ]
      : []),
  ];

  const rows = await db
    .select({
      review: schema.reviews,
      profile: schema.profiles,
      title: schema.titles,
    })
    .from(schema.reviews)
    .innerJoin(schema.profiles, eq(schema.reviews.userId, schema.profiles.id))
    .innerJoin(schema.titles, eq(schema.reviews.titleId, schema.titles.id))
    .where(and(...conditions))
    .limit(1);

  if (rows.length === 0) {
    return null;
  }

  const r = rows[0];

  let isLikedByViewer = false;
  if (options.viewerUserId) {
    const likeRows = await db
      .select({ reviewId: schema.reviewLikes.reviewId })
      .from(schema.reviewLikes)
      .where(
        and(
          eq(schema.reviewLikes.reviewId, reviewId),
          eq(schema.reviewLikes.userId, options.viewerUserId)
        )
      )
      .limit(1);
    isLikedByViewer = likeRows.length > 0;
  }

  return {
    id: r.review.id,
    userId: r.review.userId,
    titleSlug: r.title.slug,
    titleName: r.title.titleEnglish || r.title.title,
    titleType: r.title.type as MediaType,
    username: r.profile.username,
    displayName: r.profile.displayName || r.profile.username,
    userInitials: formatUserInitials(r.profile.displayName, r.profile.username),
    userColor: r.profile.avatarColor || "text-primary",
    verdict: r.review.verdict as VerdictLevel,
    content: r.review.body,
    isSpoiler: r.review.containsSpoilers,
    createdAt: timeAgo(r.review.createdAt),
    likes: r.review.likeCount,
    replies: r.review.commentCount ?? 0,
    commentCount: r.review.commentCount ?? 0,
    commentsDisabled: r.review.commentsDisabled ?? false,
    commentsAdminLocked: r.review.commentsAdminLocked ?? false,
    isLikedByViewer,
  };
}
