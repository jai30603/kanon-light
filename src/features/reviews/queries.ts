import { displayTitleSql } from "@/features/catalog/display-title";
import "server-only";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import type { Review, MediaType } from "@/lib/types";
import type { VerdictLevel } from "@/lib/verdict-config";
import { buildReviewVisibilityCondition } from "./visibility";
import { isValidUuid } from "@/lib/validation/deep-links";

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
    viewerIsAdmin?: boolean;
  } = {}
): Promise<TitleReviewsResult> {
  const sort = options.sort ?? "likes";
  const limit = Math.min(options.limit ?? 20, 50);

  // 1. Fetch title info
  const [title] = await db
    .select({
      id: schema.titles.id,
      slug: schema.titles.slug,
      title: displayTitleSql(),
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
    buildReviewVisibilityCondition({
      viewerId: options.viewerUserId,
      viewerIsAdmin: options.viewerIsAdmin,
    }),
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
      createdAtIso: new Date(r.review.createdAt).toISOString(),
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
    viewerIsAdmin?: boolean;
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

  const conditions = [
    eq(schema.reviews.userId, profile.id),
    buildReviewVisibilityCondition({
      viewerId: viewerUserId,
      viewerIsAdmin: options.viewerIsAdmin,
    }),
  ];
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
    .innerJoin(schema.profiles, eq(schema.reviews.userId, schema.profiles.id))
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
  options: { viewerUserId?: string; viewerIsAdmin?: boolean } = {}
): Promise<(Review & { isLikedByViewer?: boolean }) | null> {
  const conditions = [
    eq(schema.reviews.id, reviewId),
    buildReviewVisibilityCondition({
      viewerId: options.viewerUserId,
      viewerIsAdmin: options.viewerIsAdmin,
    }),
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

export interface ReviewPermalinkData {
  review: Review & { isLikedByViewer?: boolean };
  rawBody: string;
  isSpoiler: boolean;
  createdAt: Date;
  updatedAt: Date;
  author: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string | null;
    isPrivate: boolean;
    isSuspended: boolean;
    searchIndexingOptOut: boolean;
  };
  title: {
    id: string;
    slug: string;
    name: string;
    type: MediaType;
    year: number | null;
    isPublishable: boolean;
  };
}

/**
 * Loads a single review for the public standalone permalink page (/review/[id]).
 * Enforces canonical review visibility via buildReviewVisibilityCondition.
 * Hidden, deleted, suspended, blocked, private, or unpublishable title cases
 * return null (leading to a leak-free 404).
 */
export async function getReviewByIdForPermalink(
  reviewId: string,
  options: { viewerId?: string | null; viewerIsAdmin?: boolean } = {}
): Promise<ReviewPermalinkData | null> {
  if (!isValidUuid(reviewId)) {
    return null;
  }
  const { viewerId = null, viewerIsAdmin = false } = options;
  const visibilityCondition = buildReviewVisibilityCondition({
    viewerId,
    viewerIsAdmin,
  });

  const conditions = [eq(schema.reviews.id, reviewId), visibilityCondition];

  if (!viewerIsAdmin) {
    conditions.push(eq(schema.titles.isPublishable, true));
  }

  const [row] = await db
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

  if (!row) {
    return null;
  }

  let isLikedByViewer = false;
  if (viewerId) {
    const likeRows = await db
      .select({ reviewId: schema.reviewLikes.reviewId })
      .from(schema.reviewLikes)
      .where(
        and(
          eq(schema.reviewLikes.reviewId, reviewId),
          eq(schema.reviewLikes.userId, viewerId)
        )
      )
      .limit(1);
    isLikedByViewer = likeRows.length > 0;
  }

  const titleName =
    row.title.titleEnglish ||
    row.title.title ||
    row.title.titleNative ||
    "Untitled";

  return {
    review: {
      id: row.review.id,
      userId: row.review.userId,
      titleSlug: row.title.slug,
      titleName,
      titleType: row.title.type as MediaType,
      username: row.profile.username,
      displayName: row.profile.displayName || row.profile.username,
      userInitials: formatUserInitials(
        row.profile.displayName,
        row.profile.username
      ),
      userColor: row.profile.avatarColor || "text-primary",
      verdict: row.review.verdict as VerdictLevel,
      content: row.review.body,
      isSpoiler: row.review.containsSpoilers,
      createdAt: timeAgo(row.review.createdAt),
      likes: row.review.likeCount,
      replies: row.review.commentCount ?? 0,
      commentCount: row.review.commentCount ?? 0,
      commentsDisabled: row.review.commentsDisabled ?? false,
      commentsAdminLocked: row.review.commentsAdminLocked ?? false,
      isLikedByViewer,
    },
    rawBody: row.review.body,
    isSpoiler: row.review.containsSpoilers,
    createdAt: row.review.createdAt,
    updatedAt: row.review.updatedAt,
    author: {
      id: row.profile.id,
      username: row.profile.username,
      displayName: row.profile.displayName,
      avatarColor: row.profile.avatarColor,
      isPrivate: row.profile.isPrivate,
      isSuspended: row.profile.isSuspended,
      searchIndexingOptOut: row.profile.searchIndexingOptOut,
    },
    title: {
      id: row.title.id,
      slug: row.title.slug,
      name: titleName,
      type: row.title.type as MediaType,
      year: row.title.year,
      isPublishable: row.title.isPublishable,
    },
  };
}
