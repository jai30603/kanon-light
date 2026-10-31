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
import { cn } from "@/lib/utils";
import { CommentItem } from "@/features/comments/queries";
import {
  createCommentAction,
  deleteCommentAction,
  loadRepliesAction,
} from "@/features/comments/actions";
import { formatCommentRelativeTime } from "@/features/comments/ui-helpers";
import { ReplyItemView } from "./reply-item";
import { ReplyComposer } from "./comment-composer";
import { useRequireAuth } from "@/hooks/use-require-auth";

export interface CommentCardProps {
  comment: CommentItem;
  targetType: "review" | "collection";
  targetId: string;
  targetOwnerId?: string | null;
  currentUser?: {
    id: string;
    username: string;
    displayName?: string | null;
    avatarColor?: string | null;
    role?: string;
    isSuspended?: boolean;
  } | null;
  initialReplies?: CommentItem[];
  highlightId?: string | null;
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
  initialReplies,
  highlightId,
  onDelete,
  onReport,
  onReplyCreated,
  onReplyDeleted,
}: CommentCardProps) {
  const { requireAuth } = useRequireAuth();
  const [isSpoilerRevealed, setIsSpoilerRevealed] = React.useState(false);

  // Reply Composer State
  const [replyingTo, setReplyingTo] = React.useState<{
    commentId: string;
    username: string;
  } | null>(null);
  const [replyText, setReplyText] = React.useState("");
  const [replySpoilers, setReplySpoilers] = React.useState(false);
  const [isSubmittingReply, setIsSubmittingReply] = React.useState(false);
  const [replyError, setReplyError] = React.useState<string | null>(null);

  // Replies Thread Lazy State
  const [showReplies, setShowReplies] = React.useState(
    Boolean(initialReplies && initialReplies.length > 0)
  );
  const [replies, setReplies] = React.useState<CommentItem[]>(
    initialReplies || []
  );
  const [hasLoadedReplies, setHasLoadedReplies] = React.useState(
    Boolean(initialReplies)
  );
  const [isLoadingReplies, setIsLoadingReplies] = React.useState(false);
  const [replyDeleteTarget, setReplyDeleteTarget] = React.useState<
    string | null
  >(null);

  const isAuthor = currentUser?.id === comment.author.id;
  const isTargetOwner = currentUser?.id && targetOwnerId === currentUser.id;
  const isAdmin = currentUser?.role === "admin";
  const canDelete = isAuthor || isTargetOwner || isAdmin;

  const handleReplyTo = (target: {
    id: string;
    author: { username: string };
  }) => {
    requireAuth(() => {
      setReplyingTo({ commentId: target.id, username: target.author.username });
      setShowReplies(true);
    });
  };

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
    if (!replyingTo) return;
    const trimmed = replyText.trim();
    if (!trimmed || isSubmittingReply) return;

    setIsSubmittingReply(true);
    setReplyError(null);

    try {
      const res = await createCommentAction({
        targetType,
        targetId,
        replyToCommentId: replyingTo.commentId,
        body: trimmed,
        containsSpoilers: replySpoilers,
      });

      if (res.success && res.data) {
        const isReplyingToTopLevel = replyingTo.commentId === comment.id;
        const newReply: CommentItem = {
          id: res.data.commentId,
          reviewId: targetType === "review" ? targetId : null,
          collectionId: targetType === "collection" ? targetId : null,
          author: {
            id: currentUser?.id || "me",
            username: currentUser?.username || "user",
            displayName: currentUser?.displayName || null,
            avatarColor: currentUser?.avatarColor || "text-primary",
          },
          parentId: comment.id,
          replyToUserId: isReplyingToTopLevel ? null : replyingTo.commentId,
          replyToUsername: isReplyingToTopLevel ? null : replyingTo.username,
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
        setReplyingTo(null);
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
      <div
        id={`comment-${comment.id}`}
        className={cn(
          "border-border/60 bg-surface/50 rounded-xl border p-3 text-xs transition-colors",
          highlightId === comment.id && "ring-accent-fg/70 rounded-xl ring-2"
        )}
      >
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
                    isHighlighted={highlightId === reply.id}
                    isDeleting={replyDeleteTarget === reply.id}
                    onDelete={() => handleDeleteReply(reply.id)}
                    onReply={(r) => handleReplyTo(r)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Inline composer if user is replying to a reply within this deleted thread */}
        {replyingTo && (
          <ReplyComposer
            parentId={comment.id}
            replyToUsername={replyingTo.username}
            replyText={replyText}
            setReplyText={setReplyText}
            replySpoilers={replySpoilers}
            setReplySpoilers={setReplySpoilers}
            isSubmittingReply={isSubmittingReply}
            replyError={replyError}
            onCancel={() => setReplyingTo(null)}
            onSubmit={handleCreateReply}
          />
        )}
      </div>
    );
  }

  // 2. Suspended User Placeholder (shown when top-level comment has replies)
  if (comment.isSuspended) {
    return (
      <div
        id={`comment-${comment.id}`}
        className={cn(
          "border-border/60 bg-surface/50 rounded-xl border p-3 text-xs transition-colors",
          highlightId === comment.id && "ring-accent-fg/70 rounded-xl ring-2"
        )}
      >
        <div className="text-muted/80 flex items-center gap-2 italic">
          <span>Comment from a suspended user</span>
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
                    isHighlighted={highlightId === reply.id}
                    isDeleting={replyDeleteTarget === reply.id}
                    onDelete={() => handleDeleteReply(reply.id)}
                    onReply={(r) => handleReplyTo(r)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {replyingTo && (
          <ReplyComposer
            parentId={comment.id}
            replyToUsername={replyingTo.username}
            replyText={replyText}
            setReplyText={setReplyText}
            replySpoilers={replySpoilers}
            setReplySpoilers={setReplySpoilers}
            isSubmittingReply={isSubmittingReply}
            replyError={replyError}
            onCancel={() => setReplyingTo(null)}
            onSubmit={handleCreateReply}
          />
        )}
      </div>
    );
  }

  // 3. Blocked User Placeholder
  if (comment.isBlocked) {
    return (
      <div
        id={`comment-${comment.id}`}
        className="border-border/60 bg-surface/40 text-muted rounded-xl border p-3 text-xs"
      >
        <span>Comment from a blocked user</span>
      </div>
    );
  }

  // 4. Active Comment Presentation
  return (
    <div
      id={`comment-${comment.id}`}
      className={cn(
        "border-border bg-surface rounded-xl border p-3.5 transition-colors sm:p-4",
        highlightId === comment.id && "ring-accent-fg/70 rounded-xl ring-2"
      )}
    >
      {/* Author Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <UserAvatar
            username={comment.author.username || "user"}
            avatarColor={comment.author.avatarColor}
            size="sm"
          />
          <div>
            <div className="flex items-center gap-1.5">
              {comment.author.username ? (
                <>
                  <span className="font-heading text-text text-xs font-bold">
                    {comment.author.displayName || comment.author.username}
                  </span>
                  <span className="text-muted text-[11px]">
                    @{comment.author.username}
                  </span>
                </>
              ) : (
                <span className="text-muted text-xs font-medium">
                  Suspended user
                </span>
              )}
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
            onClick={() => {
              if (replyingTo?.commentId === comment.id) {
                setReplyingTo(null);
              } else {
                setReplyingTo({
                  commentId: comment.id,
                  username: comment.author.username,
                });
              }
            }}
            className="text-accent-fg focus-visible:ring-ring flex min-h-[44px] cursor-pointer items-center gap-1 text-xs font-semibold hover:underline focus-visible:ring-2 focus-visible:outline-none"
          >
            <CornerDownRight className="h-3.5 w-3.5" />
            <span>
              {replyingTo?.commentId === comment.id ? "Cancel reply" : "Reply"}
            </span>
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
      {replyingTo && (
        <ReplyComposer
          parentId={comment.id}
          replyToUsername={replyingTo.username}
          replyText={replyText}
          setReplyText={setReplyText}
          replySpoilers={replySpoilers}
          setReplySpoilers={setReplySpoilers}
          isSubmittingReply={isSubmittingReply}
          replyError={replyError}
          onCancel={() => setReplyingTo(null)}
          onSubmit={handleCreateReply}
        />
      )}

      {/* Nested Replies List (Depth = 1) */}
      {showReplies && (
        <div className="border-border/60 mt-3 space-y-2.5 border-l-2 pl-3 sm:pl-4">
          {replies.map((reply) => (
            <ReplyItemView
              key={reply.id}
              reply={reply}
              currentUser={currentUser}
              isTargetOwner={Boolean(isTargetOwner)}
              isAdmin={Boolean(isAdmin)}
              isHighlighted={highlightId === reply.id}
              isDeleting={replyDeleteTarget === reply.id}
              onDelete={() => handleDeleteReply(reply.id)}
              onReply={(r) => handleReplyTo(r)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
