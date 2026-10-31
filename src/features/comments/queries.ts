import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, asc, sql, inArray, count, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { maskCommentAuthor, resolveReplyToUsername } from "./rules";

export interface CommentAuthor {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
}

export interface CommentItem {
  id: string;
  reviewId: string | null;
  collectionId: string | null;
  author: CommentAuthor;
  parentId: string | null;
  replyToUserId?: string | null;
  replyToUsername?: string | null;
  body: string;
  containsSpoilers: boolean;
  deletedAt: Date | null;
  isDeleted: boolean;
  isBlocked: boolean;
  isSuspended?: boolean;
  replyCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommentsListResult {
  items: CommentItem[];
  nextCursor: string | null;
  hasMore: boolean;
  totalCount: number;
  commentsDisabled: boolean;
  commentsAdminLocked: boolean;
}

export function encodeCommentCursor(date: Date, id: string): string {
  return Buffer.from(`${date.toISOString()}|${id}`).toString("base64");
}

export function decodeCommentCursor(
  cursor: string
): { date: Date; id: string } | null {
  try {
    const raw = Buffer.from(cursor, "base64").toString("utf-8");
    const [isoStr, id] = raw.split("|");
    if (!isoStr || !id) return null;
    const date = new Date(isoStr);
    if (isNaN(date.getTime())) return null;
    return { date, id };
  } catch {
    return null;
  }
}

/**
 * Verify whether a viewer has permission to view the review or collection
 * that anchors a comment thread, using the canonical visibility and block rules.
 */
export async function verifyCommentTargetVisibility(params: {
  targetType: "review" | "collection";
  targetId: string;
  viewerId?: string | null;
}): Promise<{
  canView: boolean;
  targetOwnerId: string | null;
  titleId?: string | null;
  commentsDisabled: boolean;
  commentsAdminLocked: boolean;
  commentCount: number;
  error?: string;
}> {
  const { targetType, targetId, viewerId } = params;

  if (targetType === "review") {
    const [review] = await db
      .select({
        id: schema.reviews.id,
        userId: schema.reviews.userId,
        titleId: schema.reviews.titleId,
        commentCount: schema.reviews.commentCount,
        commentsDisabled: schema.reviews.commentsDisabled,
        commentsAdminLocked: schema.reviews.commentsAdminLocked,
        authorIsPrivate: schema.profiles.isPrivate,
      })
      .from(schema.reviews)
      .innerJoin(schema.profiles, eq(schema.reviews.userId, schema.profiles.id))
      .where(eq(schema.reviews.id, targetId))
      .limit(1);

    if (!review) {
      return {
        canView: false,
        targetOwnerId: null,
        commentsDisabled: false,
        commentsAdminLocked: false,
        commentCount: 0,
        error: "Review not found.",
      };
    }

    // 1. Author privacy check
    if (review.authorIsPrivate) {
      if (!viewerId) {
        return {
          canView: false,
          targetOwnerId: review.userId,
          commentsDisabled: review.commentsDisabled,
          commentsAdminLocked: review.commentsAdminLocked,
          commentCount: review.commentCount,
          error: "Review is private.",
        };
      }
      if (viewerId !== review.userId) {
        const [follow] = await db
          .select({ status: schema.follows.status })
          .from(schema.follows)
          .where(
            and(
              eq(schema.follows.followerId, viewerId),
              eq(schema.follows.followingId, review.userId),
              eq(schema.follows.status, "accepted")
            )
          )
          .limit(1);

        if (!follow) {
          return {
            canView: false,
            targetOwnerId: review.userId,
            commentsDisabled: review.commentsDisabled,
            commentsAdminLocked: review.commentsAdminLocked,
            commentCount: review.commentCount,
            error: "Review is private to accepted followers.",
          };
        }
      }
    }

    // 2. Bidirectional block check
    if (viewerId && viewerId !== review.userId) {
      const [block] = await db
        .select()
        .from(schema.blocks)
        .where(
          or(
            and(
              eq(schema.blocks.blockerId, viewerId),
              eq(schema.blocks.blockedId, review.userId)
            ),
            and(
              eq(schema.blocks.blockerId, review.userId),
              eq(schema.blocks.blockedId, viewerId)
            )
          )
        )
        .limit(1);

      if (block) {
        return {
          canView: false,
          targetOwnerId: review.userId,
          commentsDisabled: review.commentsDisabled,
          commentsAdminLocked: review.commentsAdminLocked,
          commentCount: review.commentCount,
          error: "Access denied.",
        };
      }
    }

    return {
      canView: true,
      targetOwnerId: review.userId,
      titleId: review.titleId,
      commentsDisabled: review.commentsDisabled,
      commentsAdminLocked: review.commentsAdminLocked,
      commentCount: review.commentCount,
    };
  } else {
    // Collection
    const [collection] = await db
      .select({
        id: schema.collections.id,
        userId: schema.collections.userId,
        isPublic: schema.collections.isPublic,
        commentCount: schema.collections.commentCount,
        commentsDisabled: schema.collections.commentsDisabled,
        commentsAdminLocked: schema.collections.commentsAdminLocked,
      })
      .from(schema.collections)
      .where(eq(schema.collections.id, targetId))
      .limit(1);

    if (!collection) {
      return {
        canView: false,
        targetOwnerId: null,
        commentsDisabled: false,
        commentsAdminLocked: false,
        commentCount: 0,
        error: "Collection not found.",
      };
    }

    const isOwner = viewerId === collection.userId;
    if (!collection.isPublic && !isOwner) {
      return {
        canView: false,
        targetOwnerId: collection.userId,
        commentsDisabled: collection.commentsDisabled,
        commentsAdminLocked: collection.commentsAdminLocked,
        commentCount: collection.commentCount,
        error: "Collection is private.",
      };
    }

    if (viewerId && !isOwner) {
      const [block] = await db
        .select()
        .from(schema.blocks)
        .where(
          or(
            and(
              eq(schema.blocks.blockerId, viewerId),
              eq(schema.blocks.blockedId, collection.userId)
            ),
            and(
              eq(schema.blocks.blockerId, collection.userId),
              eq(schema.blocks.blockedId, viewerId)
            )
          )
        )
        .limit(1);

      if (block) {
        return {
          canView: false,
          targetOwnerId: collection.userId,
          commentsDisabled: collection.commentsDisabled,
          commentsAdminLocked: collection.commentsAdminLocked,
          commentCount: collection.commentCount,
          error: "Access denied.",
        };
      }
    }

    return {
      canView: true,
      targetOwnerId: collection.userId,
      commentsDisabled: collection.commentsDisabled,
      commentsAdminLocked: collection.commentsAdminLocked,
      commentCount: collection.commentCount,
    };
  }
}

/**
 * List top-level comments for a review or collection with keyset cursor pagination.
 */
export async function getCommentsQuery(options: {
  targetType: "review" | "collection";
  targetId: string;
  cursor?: string | null;
  limit?: number;
  viewerId?: string | null;
}): Promise<CommentsListResult> {
  const limit = Math.min(Math.max(options.limit || 20, 1), 50);
  const { targetType, targetId, cursor, viewerId } = options;

  const targetAuth = await verifyCommentTargetVisibility({
    targetType,
    targetId,
    viewerId,
  });

  if (!targetAuth.canView) {
    return {
      items: [],
      nextCursor: null,
      hasMore: false,
      totalCount: 0,
      commentsDisabled: targetAuth.commentsDisabled,
      commentsAdminLocked: targetAuth.commentsAdminLocked,
    };
  }

  const targetFilter =
    targetType === "review"
      ? eq(schema.comments.reviewId, targetId)
      : eq(schema.comments.collectionId, targetId);

  const whereConditions = [
    targetFilter,
    sql`${schema.comments.parentId} IS NULL`,
  ];

  if (cursor) {
    const parsedCursor = decodeCommentCursor(cursor);
    if (parsedCursor) {
      whereConditions.push(
        sql`(${schema.comments.createdAt}, ${schema.comments.id}) < (${parsedCursor.date.toISOString()}, ${parsedCursor.id}::uuid)`
      );
    }
  }

  // 1. Fetch comments + 1 extra to determine hasMore
  const rawRows = await db
    .select({
      id: schema.comments.id,
      reviewId: schema.comments.reviewId,
      collectionId: schema.comments.collectionId,
      authorId: schema.comments.authorId,
      parentId: schema.comments.parentId,
      body: schema.comments.body,
      containsSpoilers: schema.comments.containsSpoilers,
      deletedAt: schema.comments.deletedAt,
      createdAt: schema.comments.createdAt,
      updatedAt: schema.comments.updatedAt,
      authorUsername: schema.profiles.username,
      authorDisplayName: schema.profiles.displayName,
      authorAvatarColor: schema.profiles.avatarColor,
      authorIsSuspended: schema.profiles.isSuspended,
    })
    .from(schema.comments)
    .innerJoin(
      schema.profiles,
      eq(schema.comments.authorId, schema.profiles.id)
    )
    .where(and(...whereConditions))
    .orderBy(desc(schema.comments.createdAt), desc(schema.comments.id))
    .limit(limit + 1);

  const hasMore = rawRows.length > limit;
  const pageRows = rawRows.slice(0, limit);

  if (pageRows.length === 0) {
    return {
      items: [],
      nextCursor: null,
      hasMore: false,
      totalCount: targetAuth.commentCount,
      commentsDisabled: targetAuth.commentsDisabled,
      commentsAdminLocked: targetAuth.commentsAdminLocked,
    };
  }

  // 2. Batch fetch reply counts for top-level comments
  const commentIds = pageRows.map((r) => r.id);
  const replyCountRows = await db
    .select({
      parentId: schema.comments.parentId,
      count: count(),
    })
    .from(schema.comments)
    .where(
      and(
        inArray(schema.comments.parentId, commentIds),
        sql`${schema.comments.deletedAt} IS NULL`
      )
    )
    .groupBy(schema.comments.parentId);

  const replyCountMap = new Map<string, number>();
  for (const rc of replyCountRows) {
    if (rc.parentId) {
      replyCountMap.set(rc.parentId, Number(rc.count || 0));
    }
  }

  // 3. Batch check blocks for viewer (only where viewer is blocker or blocked)
  const blockedUserIds = new Set<string>();
  if (viewerId) {
    const authorIds = Array.from(new Set(pageRows.map((r) => r.authorId)));
    if (authorIds.length > 0) {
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

      for (const b of blockRows) {
        if (b.blockerId === viewerId) blockedUserIds.add(b.blockedId);
        if (b.blockedId === viewerId) blockedUserIds.add(b.blockerId);
      }
    }
  }

  // 4. Map & filter items adhering to tombstone, suspension and block masking rules
  const items: CommentItem[] = [];
  for (const r of pageRows) {
    const replyCount = replyCountMap.get(r.id) || 0;
    const isBlocked = blockedUserIds.has(r.authorId);
    const isSuspended = Boolean(r.authorIsSuspended);
    const isDeleted = Boolean(r.deletedAt);

    // If author is blocked and there are NO replies, hide the comment completely
    if (isBlocked && replyCount === 0) {
      continue;
    }

    // If author is suspended and there are NO replies, hide the comment completely
    if (isSuspended && replyCount === 0) {
      continue;
    }

    let displayBody = r.body;
    if (isDeleted) {
      displayBody = "Comment deleted";
    } else if (isSuspended) {
      displayBody = "Comment from a suspended user";
    } else if (isBlocked) {
      displayBody = "Comment from a blocked user";
    }

    items.push({
      id: r.id,
      reviewId: r.reviewId,
      collectionId: r.collectionId,
      author: maskCommentAuthor({
        author: {
          id: r.authorId,
          username: r.authorUsername,
          displayName: r.authorDisplayName,
          avatarColor: r.authorAvatarColor,
        },
        isDeleted,
        isBlocked,
        isSuspended,
      }),
      parentId: r.parentId,
      replyToUserId: null,
      replyToUsername: null,
      body: displayBody,
      containsSpoilers:
        isDeleted || isBlocked || isSuspended ? false : r.containsSpoilers,
      deletedAt: r.deletedAt,
      isDeleted,
      isBlocked,
      isSuspended,
      replyCount,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    });
  }

  const lastItem = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && lastItem
      ? encodeCommentCursor(lastItem.createdAt, lastItem.id)
      : null;

  return {
    items,
    nextCursor,
    hasMore,
    totalCount: targetAuth.commentCount,
    commentsDisabled: targetAuth.commentsDisabled,
    commentsAdminLocked: targetAuth.commentsAdminLocked,
  };
}

/**
 * List flat replies for a top-level comment (oldest first).
 */
export async function getRepliesQuery(options: {
  parentId: string;
  limit?: number;
  viewerId?: string | null;
}): Promise<{ replies: CommentItem[]; hasMore: boolean }> {
  const limit = Math.min(Math.max(options.limit || 50, 1), 100);
  const { parentId, viewerId } = options;

  // 1. Fetch parent comment to verify existence and check target visibility
  const [parent] = await db
    .select({
      id: schema.comments.id,
      reviewId: schema.comments.reviewId,
      collectionId: schema.comments.collectionId,
    })
    .from(schema.comments)
    .where(eq(schema.comments.id, parentId))
    .limit(1);

  if (!parent) {
    return { replies: [], hasMore: false };
  }

  const targetType = parent.reviewId ? "review" : "collection";
  const targetId = parent.reviewId || parent.collectionId!;

  const targetAuth = await verifyCommentTargetVisibility({
    targetType,
    targetId,
    viewerId,
  });

  if (!targetAuth.canView) {
    return { replies: [], hasMore: false };
  }

  const replyToProfiles = alias(schema.profiles, "reply_to_profiles");

  // 2. Fetch replies (oldest first)
  const rows = await db
    .select({
      id: schema.comments.id,
      reviewId: schema.comments.reviewId,
      collectionId: schema.comments.collectionId,
      authorId: schema.comments.authorId,
      parentId: schema.comments.parentId,
      replyToUserId: schema.comments.replyToUserId,
      body: schema.comments.body,
      containsSpoilers: schema.comments.containsSpoilers,
      deletedAt: schema.comments.deletedAt,
      createdAt: schema.comments.createdAt,
      updatedAt: schema.comments.updatedAt,
      authorUsername: schema.profiles.username,
      authorDisplayName: schema.profiles.displayName,
      authorAvatarColor: schema.profiles.avatarColor,
      authorIsSuspended: schema.profiles.isSuspended,
      replyToUsername: replyToProfiles.username,
      replyToIsSuspended: replyToProfiles.isSuspended,
    })
    .from(schema.comments)
    .innerJoin(
      schema.profiles,
      eq(schema.comments.authorId, schema.profiles.id)
    )
    .leftJoin(
      replyToProfiles,
      eq(schema.comments.replyToUserId, replyToProfiles.id)
    )
    .where(
      and(
        eq(schema.comments.parentId, parentId),
        sql`${schema.comments.deletedAt} IS NULL`
      )
    )
    .orderBy(asc(schema.comments.createdAt), asc(schema.comments.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);

  // 3. Batch check blocks for viewer (only where viewer is blocker or blocked)
  const blockedUserIds = new Set<string>();
  if (viewerId) {
    const userIdsToCheck = new Set<string>();
    for (const r of pageRows) {
      if (r.authorId) userIdsToCheck.add(r.authorId);
      if (r.replyToUserId) userIdsToCheck.add(r.replyToUserId);
    }
    const checkIds = Array.from(userIdsToCheck);
    if (checkIds.length > 0) {
      const blockRows = await db
        .select()
        .from(schema.blocks)
        .where(
          or(
            and(
              eq(schema.blocks.blockerId, viewerId),
              inArray(schema.blocks.blockedId, checkIds)
            ),
            and(
              inArray(schema.blocks.blockerId, checkIds),
              eq(schema.blocks.blockedId, viewerId)
            )
          )
        );

      for (const b of blockRows) {
        if (b.blockerId === viewerId) blockedUserIds.add(b.blockedId);
        if (b.blockedId === viewerId) blockedUserIds.add(b.blockerId);
      }
    }
  }

  const replies: CommentItem[] = [];
  for (const r of pageRows) {
    const isSuspended = Boolean(r.authorIsSuspended);
    // Replies have 0 replies, so a suspended author's reply is omitted
    if (isSuspended) {
      continue;
    }

    const isBlocked = blockedUserIds.has(r.authorId);
    const isReplyToBlocked = r.replyToUserId
      ? blockedUserIds.has(r.replyToUserId)
      : false;
    const isDeleted = Boolean(r.deletedAt);

    replies.push({
      id: r.id,
      reviewId: r.reviewId,
      collectionId: r.collectionId,
      author: maskCommentAuthor({
        author: {
          id: r.authorId,
          username: r.authorUsername,
          displayName: r.authorDisplayName,
          avatarColor: r.authorAvatarColor,
        },
        isDeleted,
        isBlocked,
        isSuspended: false,
      }),
      parentId: r.parentId,
      replyToUserId: r.replyToUserId,
      replyToUsername: resolveReplyToUsername({
        username: r.replyToUsername,
        isBlocked: isReplyToBlocked,
        isSuspended: Boolean(r.replyToIsSuspended),
      }),
      body: isDeleted ? "Comment deleted" : r.body,
      containsSpoilers: isDeleted ? false : r.containsSpoilers,
      deletedAt: r.deletedAt,
      isDeleted,
      isBlocked,
      isSuspended: false,
      replyCount: 0,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    });
  }

  return { replies, hasMore };
}
