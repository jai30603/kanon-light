"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-user";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { isAdmin, requireAdmin } from "@/features/admin/auth";
import { getAppSetting } from "@/features/admin/settings-query";
import {
  createCommentSchema,
  deleteCommentSchema,
  toggleCommentsDisabledSchema,
  toggleCommentsAdminLockedSchema,
  listCommentsSchema,
  listRepliesSchema,
  loadCommentContextSchema,
} from "@/lib/validation/comments";
import { eq, and, sql, gte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  verifyCommentTargetVisibility,
  getRepliesQuery,
  CommentItem,
} from "./queries";
import { checkBlockStatus } from "@/features/chats/queries";
import { logger } from "@/lib/logger";
import {
  canPostComment,
  decideDeleteOutcome,
  resolveCommentNotificationRecipient,
  resolveReplyTarget,
  maskCommentAuthor,
} from "./rules";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
}

/**
 * Create a new comment or reply on a review or collection.
 */
export async function createCommentAction(
  input: unknown
): Promise<ActionResponse<{ commentId: string }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }
    const session = guard.user;

    // 2. Validate input schema
    const parseResult = createCommentSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid comment input.",
      };
    }

    const {
      targetType,
      targetId,
      parentId: clientParentId,
      replyToCommentId,
      body,
      containsSpoilers,
    } = parseResult.data;

    // 3. Global Kill Switch check
    const globalSetting = await getAppSetting("comments_enabled", {
      enabled: true,
    });

    // 4. Verify target existence, visibility, and locks
    const targetAuth = await verifyCommentTargetVisibility({
      targetType,
      targetId,
      viewerId: session.user.id,
    });

    if (!targetAuth.canView) {
      return {
        success: false,
        error:
          targetAuth.error ||
          "You do not have permission to view or comment on this item.",
      };
    }

    // Pure rule check for posting eligibility (kill switch, suspension, admin/owner locks)
    const eligibility = canPostComment({
      isSuspended: false, // passed assertCanPerformAction
      globalSwitch: globalSetting,
      adminLocked: targetAuth.commentsAdminLocked,
      ownerDisabled: targetAuth.commentsDisabled,
    });

    if (!eligibility.allowed) {
      return {
        success: false,
        error: eligibility.error || "Comments not allowed.",
      };
    }

    // 5. Reply resolution & depth flattening
    const targetReplyId = replyToCommentId ?? clientParentId;
    let effectiveParentId: string | null = null;
    let effectiveReplyToUserId: string | null = null;
    let repliedCommentAuthorId: string | null = null;

    if (targetReplyId) {
      const [repliedComment] = await db
        .select({
          id: schema.comments.id,
          authorId: schema.comments.authorId,
          parentId: schema.comments.parentId,
          reviewId: schema.comments.reviewId,
          collectionId: schema.comments.collectionId,
          deletedAt: schema.comments.deletedAt,
        })
        .from(schema.comments)
        .where(eq(schema.comments.id, targetReplyId))
        .limit(1);

      if (!repliedComment) {
        return { success: false, error: "Comment not found." };
      }

      // Cannot reply to a tombstoned / deleted comment
      if (repliedComment.deletedAt !== null) {
        return { success: false, error: "Cannot reply to a deleted comment." };
      }

      // Target must match
      if (targetType === "review" && repliedComment.reviewId !== targetId) {
        return { success: false, error: "Reply target mismatch." };
      }
      if (
        targetType === "collection" &&
        repliedComment.collectionId !== targetId
      ) {
        return { success: false, error: "Reply target mismatch." };
      }

      // Bidirectional block check with replied comment author
      if (repliedComment.authorId !== session.user.id) {
        const authorBlock = await checkBlockStatus(
          session.user.id,
          repliedComment.authorId
        );
        if (authorBlock.isBlocked) {
          return {
            success: false,
            error:
              "Cannot reply to a user you have blocked or who has blocked you.",
          };
        }
      }

      const replyTarget = resolveReplyTarget({
        repliedComment: {
          id: repliedComment.id,
          parentId: repliedComment.parentId,
          authorId: repliedComment.authorId,
        },
        actorId: session.user.id,
      });

      effectiveParentId = replyTarget.parentId;
      effectiveReplyToUserId = replyTarget.replyToUserId;
      repliedCommentAuthorId = repliedComment.authorId;
    }

    // 6. Rate limit: 30 comments per hour per user
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:comments`,
      maxAttempts: 30,
      windowMs: 60 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error:
          "Comment rate limit exceeded (maximum 30 per hour). Please try again later.",
      };
    }

    // 7. Duplicate text guard: same user, same target, same normalized text within 10 minutes
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const targetFilter =
      targetType === "review"
        ? eq(schema.comments.reviewId, targetId)
        : eq(schema.comments.collectionId, targetId);

    const [recentDuplicate] = await db
      .select({ id: schema.comments.id })
      .from(schema.comments)
      .where(
        and(
          eq(schema.comments.authorId, session.user.id),
          targetFilter,
          gte(schema.comments.createdAt, tenMinutesAgo),
          sql`trim(lower(${schema.comments.body})) = trim(lower(${body}))`
        )
      )
      .limit(1);

    if (recentDuplicate) {
      return {
        success: false,
        error:
          "Duplicate comment detected. Please wait before posting the same comment again.",
      };
    }

    // 8. Insert comment
    const [inserted] = await db
      .insert(schema.comments)
      .values({
        reviewId: targetType === "review" ? targetId : null,
        collectionId: targetType === "collection" ? targetId : null,
        authorId: session.user.id,
        parentId: effectiveParentId,
        replyToUserId: effectiveReplyToUserId,
        body,
        containsSpoilers,
      })
      .returning({ id: schema.comments.id });

    if (!inserted) {
      return { success: false, error: "Failed to create comment." };
    }

    // 9. In-App Notification (Top-level notifies target owner, reply notifies replied-to author)
    let isRecipientSuspended = false;
    const targetRecipientId = effectiveParentId
      ? repliedCommentAuthorId
      : targetAuth.targetOwnerId;
    if (targetRecipientId) {
      const [recipientProfile] = await db
        .select({ isSuspended: schema.profiles.isSuspended })
        .from(schema.profiles)
        .where(eq(schema.profiles.id, targetRecipientId))
        .limit(1);
      isRecipientSuspended = Boolean(recipientProfile?.isSuspended);
    }

    const notif = resolveCommentNotificationRecipient({
      actorId: session.user.id,
      parentId: effectiveParentId,
      repliedCommentAuthorId,
      targetOwnerId: targetAuth.targetOwnerId,
      isRecipientBlocked: false, // blocks already verified
      isRecipientSuspended,
    });

    if (notif.shouldNotify && notif.recipientId && notif.type) {
      await db
        .insert(schema.notifications)
        .values({
          recipientId: notif.recipientId,
          actorId: session.user.id,
          type: notif.type,
          commentId: inserted.id,
          reviewId: targetType === "review" ? targetId : null,
          titleId: targetAuth.titleId ?? null,
        })
        .onConflictDoNothing();
    }

    if (targetType === "review") {
      revalidatePath("/kanongram");
    } else {
      revalidatePath(`/collections/${targetId}`);
    }

    return {
      success: true,
      data: { commentId: inserted.id },
    };
  } catch (err) {
    logger.error("createCommentAction error", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to post comment.",
    };
  }
}

/**
 * Delete a comment with tombstone rules.
 * Allowed for:
 * 1. Comment author
 * 2. Target owner (owner of the review or collection)
 * 3. Platform administrator
 */
export async function deleteCommentAction(
  input: unknown
): Promise<ActionResponse<{ deleted: boolean; tombstoned: boolean }>> {
  try {
    const guard = await requireActiveUser({
      allowlistedAction: "delete_comment",
    });
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }
    const session = guard.user;

    const parseResult = deleteCommentSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid comment ID.",
      };
    }

    const { commentId } = parseResult.data;

    // 1. Fetch comment details
    const [comment] = await db
      .select({
        id: schema.comments.id,
        authorId: schema.comments.authorId,
        parentId: schema.comments.parentId,
        reviewId: schema.comments.reviewId,
        collectionId: schema.comments.collectionId,
        deletedAt: schema.comments.deletedAt,
      })
      .from(schema.comments)
      .where(eq(schema.comments.id, commentId))
      .limit(1);

    if (!comment) {
      return { success: false, error: "Comment not found." };
    }

    // 2. Fetch target owner
    let targetOwnerId: string | null = null;
    if (comment.reviewId) {
      const [review] = await db
        .select({ userId: schema.reviews.userId })
        .from(schema.reviews)
        .where(eq(schema.reviews.id, comment.reviewId))
        .limit(1);
      targetOwnerId = review?.userId ?? null;
    } else if (comment.collectionId) {
      const [collection] = await db
        .select({ userId: schema.collections.userId })
        .from(schema.collections)
        .where(eq(schema.collections.id, comment.collectionId))
        .limit(1);
      targetOwnerId = collection?.userId ?? null;
    }

    // 3. Check active replies if top-level
    let hasActiveReplies = false;
    if (comment.parentId === null) {
      const [activeReply] = await db
        .select({ id: schema.comments.id })
        .from(schema.comments)
        .where(
          and(
            eq(schema.comments.parentId, comment.id),
            sql`${schema.comments.deletedAt} IS NULL`
          )
        )
        .limit(1);
      hasActiveReplies = Boolean(activeReply);
    }

    const callerIsAdmin = await isAdmin(session.user.id);

    // 4. Pure rule decision for authorization and deletion outcome
    const outcome = decideDeleteOutcome({
      callerUserId: session.user.id,
      commentAuthorId: comment.authorId,
      targetOwnerId,
      callerIsAdmin,
      isTopLevel: comment.parentId === null,
      hasActiveReplies,
    });

    if (!outcome.authorized) {
      return {
        success: false,
        error:
          outcome.error ||
          "Forbidden: You are not authorized to delete this comment.",
      };
    }

    let isTombstoned = false;
    if (outcome.action === "soft_delete_tombstone") {
      await db
        .update(schema.comments)
        .set({
          deletedAt: new Date(),
          body: "",
        })
        .where(eq(schema.comments.id, comment.id));
      isTombstoned = true;
    } else {
      await db
        .delete(schema.comments)
        .where(eq(schema.comments.id, comment.id));
    }

    if (comment.reviewId) {
      revalidatePath("/kanongram");
    } else if (comment.collectionId) {
      revalidatePath(`/collections/${comment.collectionId}`);
    }

    return {
      success: true,
      data: { deleted: true, tombstoned: isTombstoned },
    };
  } catch (err) {
    logger.error("deleteCommentAction error", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete comment.",
    };
  }
}

/**
 * Toggle comments_disabled on a review or collection (Owner only).
 */
export async function toggleCommentsDisabledAction(
  input: unknown
): Promise<ActionResponse<{ disabled: boolean }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }
    const session = guard.user;

    const parseResult = toggleCommentsDisabledSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input.",
      };
    }

    const { targetType, targetId, disabled } = parseResult.data;

    if (targetType === "review") {
      const [review] = await db
        .select({ userId: schema.reviews.userId })
        .from(schema.reviews)
        .where(eq(schema.reviews.id, targetId))
        .limit(1);

      if (!review) {
        return { success: false, error: "Review not found." };
      }
      if (review.userId !== session.user.id) {
        return {
          success: false,
          error: "Only the review author can toggle comments.",
        };
      }

      await db
        .update(schema.reviews)
        .set({ commentsDisabled: disabled })
        .where(eq(schema.reviews.id, targetId));
    } else {
      const [collection] = await db
        .select({ userId: schema.collections.userId })
        .from(schema.collections)
        .where(eq(schema.collections.id, targetId))
        .limit(1);

      if (!collection) {
        return { success: false, error: "Collection not found." };
      }
      if (collection.userId !== session.user.id) {
        return {
          success: false,
          error: "Only the collection creator can toggle comments.",
        };
      }

      await db
        .update(schema.collections)
        .set({ commentsDisabled: disabled })
        .where(eq(schema.collections.id, targetId));
    }

    return { success: true, data: { disabled } };
  } catch (err) {
    logger.error("toggleCommentsDisabledAction error", err);
    return { success: false, error: "Failed to update comment settings." };
  }
}

/**
 * Admin action to lock or unlock comments on a review or collection.
 */
export async function toggleCommentsAdminLockedAction(
  input: unknown
): Promise<ActionResponse<{ locked: boolean }>> {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return { success: false, error: auth.error };
    }

    const parseResult = toggleCommentsAdminLockedSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input.",
      };
    }

    const { targetType, targetId, locked } = parseResult.data;

    if (targetType === "review") {
      await db
        .update(schema.reviews)
        .set({ commentsAdminLocked: locked })
        .where(eq(schema.reviews.id, targetId));
    } else {
      await db
        .update(schema.collections)
        .set({ commentsAdminLocked: locked })
        .where(eq(schema.collections.id, targetId));
    }

    revalidatePath("/admin/content");
    return { success: true, data: { locked } };
  } catch (err) {
    logger.error("toggleCommentsAdminLockedAction error", err);
    return { success: false, error: "Failed to update admin lock." };
  }
}

/**
 * Lazy load comments for a review or collection.
 * Server action resolving viewerId from the session on the server.
 */
export async function loadCommentsAction(
  input: unknown
): Promise<ActionResponse<import("./queries").CommentsListResult>> {
  try {
    const parseResult = listCommentsSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error:
          parseResult.error.issues[0]?.message || "Invalid input parameters.",
      };
    }
    const { targetType, targetId, cursor, limit } = parseResult.data;

    const session = await getCurrentUser();
    const viewerId = session?.user?.id ?? null;

    const { getCommentsQuery } = await import("./queries");
    const result = await getCommentsQuery({
      targetType,
      targetId,
      cursor,
      limit,
      viewerId,
    });

    return {
      success: true,
      data: result,
    };
  } catch (err) {
    logger.error("loadCommentsAction error", err);
    return {
      success: false,
      error: "Failed to load comments.",
    };
  }
}

/**
 * Lazy load replies for a parent comment.
 * Server action resolving viewerId from the session on the server.
 */
export async function loadRepliesAction(input: unknown): Promise<
  ActionResponse<{
    replies: import("./queries").CommentItem[];
    hasMore: boolean;
  }>
> {
  try {
    const parseResult = listRepliesSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error:
          parseResult.error.issues[0]?.message || "Invalid input parameters.",
      };
    }
    const { parentId, limit } = parseResult.data;

    const session = await getCurrentUser();
    const viewerId = session?.user?.id ?? null;

    const { getRepliesQuery } = await import("./queries");
    const result = await getRepliesQuery({
      parentId,
      limit,
      viewerId,
    });

    return {
      success: true,
      data: result,
    };
  } catch (err) {
    logger.error("loadRepliesAction error", err);
    return {
      success: false,
      error: "Failed to load replies.",
    };
  }
}

/**
 * Load the comment context for a targeted comment or reply deep link.
 * Returns the top-level thread with its replies, or null if deleted/blocked/hidden.
 */
export async function loadCommentContextAction(input: unknown): Promise<
  ActionResponse<{
    thread: CommentItem;
    replies: CommentItem[];
    highlightId: string;
  } | null>
> {
  try {
    const parseResult = loadCommentContextSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error:
          parseResult.error.issues[0]?.message || "Invalid input parameters.",
      };
    }
    const { targetType, targetId, commentId } = parseResult.data;

    const session = await getCurrentUser();
    const viewerId = session?.user?.id ?? null;

    // 1. Target visibility check
    const targetAuth = await verifyCommentTargetVisibility({
      targetType,
      targetId,
      viewerId,
    });

    if (!targetAuth.canView) {
      return { success: true, data: null };
    }

    // 2. Fetch targeted comment row
    const [targetedComment] = await db
      .select({
        id: schema.comments.id,
        authorId: schema.comments.authorId,
        reviewId: schema.comments.reviewId,
        collectionId: schema.comments.collectionId,
        parentId: schema.comments.parentId,
        deletedAt: schema.comments.deletedAt,
      })
      .from(schema.comments)
      .where(eq(schema.comments.id, commentId))
      .limit(1);

    if (!targetedComment || targetedComment.deletedAt !== null) {
      return { success: true, data: null };
    }

    if (targetType === "review" && targetedComment.reviewId !== targetId) {
      return { success: true, data: null };
    }
    if (
      targetType === "collection" &&
      targetedComment.collectionId !== targetId
    ) {
      return { success: true, data: null };
    }

    // Check block against targeted comment author
    if (viewerId && viewerId !== targetedComment.authorId) {
      const targetedBlock = await checkBlockStatus(
        viewerId,
        targetedComment.authorId
      );
      if (targetedBlock.isBlocked) {
        return { success: true, data: null };
      }
    }

    // 3. Resolve top-level parent ID
    const topLevelId = targetedComment.parentId ?? targetedComment.id;

    // 4. Fetch top-level comment
    const [topLevelRow] = await db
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
      })
      .from(schema.comments)
      .innerJoin(
        schema.profiles,
        eq(schema.comments.authorId, schema.profiles.id)
      )
      .where(eq(schema.comments.id, topLevelId))
      .limit(1);

    if (!topLevelRow) {
      return { success: true, data: null };
    }

    let isTopLevelBlocked = false;
    if (viewerId && viewerId !== topLevelRow.authorId) {
      const topBlock = await checkBlockStatus(viewerId, topLevelRow.authorId);
      isTopLevelBlocked = topBlock.isBlocked;
    }

    // Fetch replies for this thread
    const repliesRes = await getRepliesQuery({
      parentId: topLevelId,
      limit: 100,
      viewerId,
    });

    const isTopLevelDeleted = Boolean(topLevelRow.deletedAt);
    if (isTopLevelBlocked && repliesRes.replies.length === 0) {
      return { success: true, data: null };
    }

    const thread: CommentItem = {
      id: topLevelRow.id,
      reviewId: topLevelRow.reviewId,
      collectionId: topLevelRow.collectionId,
      author: maskCommentAuthor({
        author: {
          id: topLevelRow.authorId,
          username: topLevelRow.authorUsername,
          displayName: topLevelRow.authorDisplayName,
          avatarColor: topLevelRow.authorAvatarColor,
        },
        isDeleted: isTopLevelDeleted,
        isBlocked: isTopLevelBlocked,
      }),
      parentId: null,
      replyToUserId: null,
      replyToUsername: null,
      body: isTopLevelDeleted
        ? "Comment deleted"
        : isTopLevelBlocked
          ? "Comment from a blocked user"
          : topLevelRow.body,
      containsSpoilers:
        isTopLevelDeleted || isTopLevelBlocked
          ? false
          : topLevelRow.containsSpoilers,
      deletedAt: topLevelRow.deletedAt,
      isDeleted: isTopLevelDeleted,
      isBlocked: isTopLevelBlocked,
      replyCount: repliesRes.replies.length,
      createdAt: topLevelRow.createdAt,
      updatedAt: topLevelRow.updatedAt,
    };

    return {
      success: true,
      data: {
        thread,
        replies: repliesRes.replies,
        highlightId: commentId,
      },
    };
  } catch (err) {
    logger.error("loadCommentContextAction error", err);
    return { success: true, data: null };
  }
}
