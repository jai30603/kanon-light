/**
 * Pure domain rules for comments on reviews and collections.
 * These pure functions contain zero DB/I-O side-effects and are
 * directly invoked by server actions and verified in the Vitest suite.
 */

export interface CanPostCommentContext {
  isSuspended: boolean;
  globalSwitch: { success: boolean; value: { enabled: boolean } };
  adminLocked: boolean;
  ownerDisabled: boolean;
}

export interface CanPostCommentResult {
  allowed: boolean;
  error?: string;
}

/**
 * Determines whether a user is eligible to post a comment based on:
 * 1. User suspension status
 * 2. Platform-wide global feature kill-switch (fails closed if DB throws)
 * 3. Administrator thread lock
 * 4. Content owner discussion toggle
 */
export function canPostComment(
  ctx: CanPostCommentContext
): CanPostCommentResult {
  if (ctx.isSuspended) {
    return {
      allowed: false,
      error: "Account suspended. You cannot post comments.",
    };
  }

  if (!ctx.globalSwitch.success) {
    return {
      allowed: false,
      error:
        "Comments system is currently unavailable. Please try again later.",
    };
  }

  if (!ctx.globalSwitch.value.enabled) {
    return {
      allowed: false,
      error: "Comments are currently disabled across the platform.",
    };
  }

  if (ctx.adminLocked) {
    return {
      allowed: false,
      error: "Comments on this item have been locked by an administrator.",
    };
  }

  if (ctx.ownerDisabled) {
    return {
      allowed: false,
      error: "Comments have been turned off for this item.",
    };
  }

  return { allowed: true };
}

export interface DecideDeleteOutcomeParams {
  callerUserId: string;
  commentAuthorId: string;
  targetOwnerId: string | null;
  callerIsAdmin: boolean;
  isTopLevel: boolean;
  hasActiveReplies: boolean;
}

export interface DecideDeleteOutcomeResult {
  authorized: boolean;
  action: "hard_delete" | "soft_delete_tombstone";
  error?: string;
}

/**
 * Evaluates deletion permissions and tombstone vs hard delete:
 * - Allowed for: comment author, target owner, platform admin.
 * - Top-level comment with active replies -> Soft-delete tombstone (deletedAt = now, body = "").
 * - Top-level comment without active replies -> Hard delete.
 * - Reply (depth = 1) -> Always hard delete.
 */
export function decideDeleteOutcome(
  params: DecideDeleteOutcomeParams
): DecideDeleteOutcomeResult {
  const isAuthor = params.callerUserId === params.commentAuthorId;
  const isTargetOwner =
    params.targetOwnerId !== null &&
    params.callerUserId === params.targetOwnerId;
  const isAdmin = params.callerIsAdmin;

  if (!isAuthor && !isTargetOwner && !isAdmin) {
    return {
      authorized: false,
      action: "hard_delete",
      error: "Forbidden: You are not authorized to delete this comment.",
    };
  }

  if (params.isTopLevel && params.hasActiveReplies) {
    return {
      authorized: true,
      action: "soft_delete_tombstone",
    };
  }

  return {
    authorized: true,
    action: "hard_delete",
  };
}

export interface ResolveCommentNotificationParams {
  actorId: string;
  parentId?: string | null;
  parentCommentAuthorId?: string | null;
  repliedCommentAuthorId?: string | null;
  targetOwnerId: string | null;
  isRecipientBlocked: boolean;
  isRecipientSuspended?: boolean;
}

export interface CommentNotificationResolution {
  shouldNotify: boolean;
  recipientId: string | null;
  type: "comment" | "reply" | null;
}

/**
 * Resolves notification recipient and type for comment activities:
 * - Reply notifies the author being replied to (repliedCommentAuthorId).
 * - The top-level author is not additionally notified unless they are the replied-to author.
 * - Top-level comment notifies review/collection owner.
 * - Self-notifications are strictly suppressed.
 * - Blocked or suspended relationships are suppressed.
 */
export function resolveCommentNotificationRecipient(
  params: ResolveCommentNotificationParams
): CommentNotificationResolution {
  if (params.isRecipientSuspended) {
    return { shouldNotify: false, recipientId: null, type: null };
  }

  const isReply = Boolean(
    params.parentId ||
    params.parentCommentAuthorId ||
    params.repliedCommentAuthorId
  );
  const targetRecipientId = isReply
    ? (params.repliedCommentAuthorId ?? params.parentCommentAuthorId)
    : params.targetOwnerId;

  if (!targetRecipientId) {
    return { shouldNotify: false, recipientId: null, type: null };
  }

  if (targetRecipientId === params.actorId) {
    return { shouldNotify: false, recipientId: null, type: null };
  }

  if (params.isRecipientBlocked) {
    return { shouldNotify: false, recipientId: null, type: null };
  }

  return {
    shouldNotify: true,
    recipientId: targetRecipientId,
    type: isReply ? "reply" : "comment",
  };
}

export interface ResolveReplyTargetParams {
  repliedComment: {
    id: string;
    parentId: string | null;
    authorId: string;
  };
  actorId: string;
}

export interface ResolvedReplyTarget {
  parentId: string;
  replyToUserId: string | null;
}

/**
 * Derives the flat depth=1 parent ID and reply-to user ID on the server.
 * Never trusts a client-supplied parent ID or user ID.
 * If replying to a reply, parentId flattens to the replied comment's parentId.
 * If replying to oneself, replyToUserId is set to null.
 */
export function resolveReplyTarget(
  params: ResolveReplyTargetParams
): ResolvedReplyTarget {
  const parentId = params.repliedComment.parentId ?? params.repliedComment.id;
  const replyToUserId =
    params.repliedComment.authorId === params.actorId
      ? null
      : params.repliedComment.authorId;

  return {
    parentId,
    replyToUserId,
  };
}

/**
 * Resolves the display @username for reply tags:
 * Hides tag if the tagged user has a block relationship with the viewer, profile is gone, or user is suspended.
 */
export function resolveReplyToUsername(params: {
  username?: string | null;
  isBlocked: boolean;
  isSuspended?: boolean;
}): string | null {
  if (params.isBlocked || params.isSuspended || !params.username) {
    return null;
  }
  return params.username;
}

export interface RawCommentAuthor {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string | null;
}

export interface MaskedCommentAuthor {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
}

/**
 * Masks comment author metadata according to privacy and tombstone rules:
 * - When deleted or suspended, returns a blank author (empty id, username & displayName, neutral avatar).
 *   The UI will display "Suspended user" without linking.
 * - When author is blocked by viewer, displays "blocked_user" placeholder.
 * - Otherwise, returns the real author details.
 */
export function maskCommentAuthor(params: {
  author: RawCommentAuthor;
  isDeleted: boolean;
  isBlocked: boolean;
  isSuspended?: boolean;
}): MaskedCommentAuthor {
  if (params.isDeleted || params.isSuspended) {
    return {
      id: "",
      username: "",
      displayName: "",
      avatarColor: "text-muted",
    };
  }

  if (params.isBlocked) {
    return {
      id: params.author.id,
      username: "blocked_user",
      displayName: "Blocked User",
      avatarColor: "text-muted",
    };
  }

  return {
    id: params.author.id,
    username: params.author.username,
    displayName: params.author.displayName,
    avatarColor: params.author.avatarColor || "text-primary",
  };
}
