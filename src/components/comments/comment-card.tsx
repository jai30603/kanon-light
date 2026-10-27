"use client";

import * as React from "react";
import {
  Trash2,
  Flag,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  CornerDownRight,
} from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import { CommentItem } from "@/features/comments/queries";
import {
  createCommentAction,
  deleteCommentAction,
  loadRepliesAction,
} from "@/features/comments/actions";
import { formatCommentRelativeTime } from "@/features/comments/ui-helpers";
import { ReplyItemView } from "./reply-item";
import { ReplyComposer } from "./comment-composer";

export interface CommentCardProps {
  comment: CommentItem;
  targetType: "review" | "collection";
  targetId: string;
  targetOwnerId?: string | null;
  currentUser?: {
    id: string;
    username: string;
    role?: string;
    isSuspended?: boolean;
  } | null;
  onDelete: () => void;
  onReport: () => void;
  onReplyCreated: (reply: CommentItem) => void;
  onReplyDeleted: (replyId: string) => void;
}

export function CommentCard({
  comment,
  targetType,
  targetId,
  targetOwnerId,
  currentUser,
  onDelete,
  onReport,
  onReplyCreated,
  onReplyDeleted,
}: CommentCardProps) {
  const [isSpoilerRevealed, setIsSpoilerRevealed] = React.useState(false);

  // Reply Composer State
  const [isReplying, setIsReplying] = React.useState(false);
  const [replyText, setReplyText] = React.useState("");
  const [replySpoilers, setReplySpoilers] = React.useState(false);
  const [isSubmittingReply, setIsSubmittingReply] = React.useState(false);
  const [replyError, setReplyError] = React.useState<string | null>(null);

  // Replies Thread Lazy State
  const [showReplies, setShowReplies] = React.useState(false);
  const [replies, setReplies] = React.useState<CommentItem[]>([]);
  const [hasLoadedReplies, setHasLoadedReplies] = React.useState(false);
  const [isLoadingReplies, setIsLoadingReplies] = React.useState(false);
  const [replyDeleteTarget, setReplyDeleteTarget] = React.useState<
    string | null
  >(null);

  const isAuthor = currentUser?.id === comment.author.id;
  const isTargetOwner = currentUser?.id && targetOwnerId === currentUser.id;
  const isAdmin = currentUser?.role === "admin";
  const canDelete = isAuthor || isTargetOwner || isAdmin;

  const toggleRepliesThread = async () => {
    if (!showReplies && !hasLoadedReplies) {
      setIsLoadingReplies(true);
      try {
        const res = await loadRepliesAction({
          parentId: comment.id,
        });
        if (res.success && res.data) {
          setReplies(res.data.replies);
          setHasLoadedReplies(true);
        }
      } finally {
        setIsLoadingReplies(false);
      }
    }
    setShowReplies((prev) => !prev);
  };

  const handleCreateReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || isSubmittingReply) return;

    setIsSubmittingReply(true);
    setReplyError(null);

    try {
      const res = await createCommentAction({
        targetType,
        targetId,
        parentId: comment.id,
        body: trimmed,
        containsSpoilers: replySpoilers,
      });

      if (res.success && res.data) {
        const newReply: CommentItem = {
          id: res.data.commentId,
          reviewId: targetType === "review" ? targetId : null,
          collectionId: targetType === "collection" ? targetId : null,
          author: {
            id: currentUser?.id || "me",
            username: currentUser?.username || "user",
            displayName: null,
            avatarColor: "text-primary",
          },
          parentId: comment.id,
          body: trimmed,
          containsSpoilers: replySpoilers,
          deletedAt: null,
          isDeleted: false,
          isBlocked: false,
          replyCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        setReplies((prev) => [...prev, newReply]);
        setHasLoadedReplies(true);
        setShowReplies(true);
        onReplyCreated(newReply);
        setReplyText("");
        setReplySpoilers(false);
        setIsReplying(false);
      } else {
        setReplyError(res.error || "Failed to post reply.");
      }
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : "Failed to post reply."
      );
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleDeleteReply = async (replyId: string) => {
    setReplyDeleteTarget(replyId);
    try {
      const res = await deleteCommentAction({ commentId: replyId });
      if (res.success) {
        setReplies((prev) => prev.filter((r) => r.id !== replyId));
        onReplyDeleted(replyId);
      }
    } finally {
      setReplyDeleteTarget(null);
    }
  };

  // 1. Tombstone Comment Presentation
  if (comment.isDeleted) {
    return (
      <div className="border-border/60 bg-surface/50 rounded-xl border p-3 text-xs">
        <div className="text-muted/80 flex items-center gap-2 italic">
          <Trash2 className="h-3.5 w-3.5" />
          <span>Comment deleted</span>
        </div>

        {/* Existing replies are still expandable */}
        {comment.replyCount > 0 && (
          <div className="mt-2.5">
            <button
              type="button"
              onClick={toggleRepliesThread}
              className="text-accent-fg focus-visible:ring-ring flex min-h-[44px] cursor-pointer items-center gap-1.5 text-xs font-semibold hover:underline focus-visible:ring-2 focus-visible:outline-none"
            >
              {isLoadingReplies ? (
                <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
              ) : showReplies ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              <span>
                {showReplies
                  ? "Hide replies"
                  : `View ${comment.replyCount} ${comment.replyCount === 1 ? "reply" : "replies"}`}
              </span>
            </button>

            {showReplies && (
              <div className="border-border/60 mt-2 space-y-2 border-l pl-3 sm:pl-4">
                {replies.map((reply) => (
                  <ReplyItemView
                    key={reply.id}
                    reply={reply}
                    currentUser={currentUser}
                    isTargetOwner={Boolean(isTargetOwner)}
                    isAdmin={Boolean(isAdmin)}
                    isDeleting={replyDeleteTarget === reply.id}
                    onDelete={() => handleDeleteReply(reply.id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 2. Blocked User Placeholder
  if (comment.isBlocked) {
    return (
      <div className="border-border/60 bg-surface/40 text-muted rounded-xl border p-3 text-xs">
        <span>Comment from a blocked user</span>
      </div>
    );
  }

  // 3. Active Comment Presentation
  return (
    <div className="border-border bg-surface rounded-xl border p-3.5 sm:p-4">
      {/* Author Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <UserAvatar
            username={comment.author.username}
            avatarColor={comment.author.avatarColor}
            size="sm"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-heading text-text text-xs font-bold">
                {comment.author.displayName || comment.author.username}
              </span>
              <span className="text-muted text-[11px]">
                @{comment.author.username}
              </span>
            </div>
            <span className="text-muted block text-[10px]">
              {formatCommentRelativeTime(comment.createdAt)}
            </span>
          </div>
        </div>

        {/* Action Menu / Buttons */}
        <div className="flex items-center gap-1">
          {canDelete ? (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Delete comment"
              className="text-muted hover:text-destructive focus-visible:ring-ring flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md p-1.5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onReport}
              aria-label="Report comment"
              className="text-muted hover:text-amber focus-visible:ring-ring flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md p-1.5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <Flag className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Comment Body with Spoiler Protection */}
      <div className="mt-2 text-xs">
        {comment.containsSpoilers && !isSpoilerRevealed ? (
          <div className="relative overflow-hidden rounded-lg">
            <p className="text-text/20 break-words whitespace-pre-wrap blur-sm filter select-none">
              {comment.body}
            </p>
            <div className="bg-surface-2/80 absolute inset-0 flex items-center justify-center backdrop-blur-xs">
              <button
                type="button"
                onClick={() => setIsSpoilerRevealed(true)}
                className="bg-surface hover:bg-elevated border-border text-text focus-visible:ring-ring flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-4 py-1 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Contains spoilers • Click to show</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="text-text leading-relaxed break-words whitespace-pre-wrap">
              {comment.body}
            </p>
            {comment.containsSpoilers && (
              <button
                type="button"
                onClick={() => setIsSpoilerRevealed(false)}
                className="text-muted hover:text-text focus-visible:ring-ring flex min-h-[44px] cursor-pointer items-center gap-1 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
              >
                <EyeOff className="h-3 w-3" />
                <span>Hide spoiler</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer / Reply Action Row */}
      <div className="mt-3 flex items-center gap-3 pt-1 text-xs">
        {currentUser && !currentUser.isSuspended && (
          <button
            type="button"
            onClick={() => setIsReplying((prev) => !prev)}
            className="text-accent-fg focus-visible:ring-ring flex min-h-[44px] cursor-pointer items-center gap-1 text-xs font-semibold hover:underline focus-visible:ring-2 focus-visible:outline-none"
          >
            <CornerDownRight className="h-3.5 w-3.5" />
            <span>{isReplying ? "Cancel reply" : "Reply"}</span>
          </button>
        )}

        {comment.replyCount > 0 && (
          <button
            type="button"
            onClick={toggleRepliesThread}
            className="text-muted hover:text-text focus-visible:ring-ring flex min-h-[44px] cursor-pointer items-center gap-1 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
          >
            {isLoadingReplies ? (
              <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
            ) : showReplies ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            <span>
              {showReplies
                ? "Hide replies"
                : `View ${comment.replyCount} ${comment.replyCount === 1 ? "reply" : "replies"}`}
            </span>
          </button>
        )}
      </div>

      {/* Inline Reply Composer (Depth = 1 only) */}
      {isReplying && (
        <ReplyComposer
          parentId={comment.id}
          replyToUsername={comment.author.username}
          replyText={replyText}
          setReplyText={setReplyText}
          replySpoilers={replySpoilers}
          setReplySpoilers={setReplySpoilers}
          isSubmittingReply={isSubmittingReply}
          replyError={replyError}
          onCancel={() => setIsReplying(false)}
          onSubmit={handleCreateReply}
        />
      )}

      {/* Nested Replies List (Depth = 1, No reply button on replies) */}
      {showReplies && (
        <div className="border-border/60 mt-3 space-y-2.5 border-l-2 pl-3 sm:pl-4">
          {replies.map((reply) => (
            <ReplyItemView
              key={reply.id}
              reply={reply}
              currentUser={currentUser}
              isTargetOwner={Boolean(isTargetOwner)}
              isAdmin={Boolean(isAdmin)}
              isDeleting={replyDeleteTarget === reply.id}
              onDelete={() => handleDeleteReply(reply.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
