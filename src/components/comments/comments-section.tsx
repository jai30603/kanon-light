"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  MessageSquare,
  Send,
  Trash2,
  Flag,
  Lock,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CornerDownRight,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ReportDialog } from "@/components/reports/report-dialog";
import { CommentItem } from "@/features/comments/queries";
import {
  createCommentAction,
  deleteCommentAction,
  loadCommentsAction,
  loadRepliesAction,
  toggleCommentsDisabledAction,
} from "@/features/comments/actions";
import {
  formatCommentRelativeTime,
  computeCommentRemaining,
  resolveCommentSectionState,
} from "@/features/comments/ui-helpers";

export interface CommentsSectionProps {
  targetType: "review" | "collection";
  targetId: string;
  targetOwnerId?: string | null;
  initialCommentCount: number;
  commentsDisabled?: boolean;
  commentsAdminLocked?: boolean;
  autoOpen?: boolean;
  currentUser?: {
    id: string;
    username: string;
    displayName?: string | null;
    avatarColor?: string | null;
    role?: string;
    isSuspended?: boolean;
  } | null;
  onCommentCountChange?: (newCount: number) => void;
  className?: string;
}

export function CommentsSection({
  targetType,
  targetId,
  targetOwnerId,
  initialCommentCount,
  commentsDisabled: initialDisabled = false,
  commentsAdminLocked: initialAdminLocked = false,
  autoOpen = false,
  currentUser,
  onCommentCountChange,
  className,
}: CommentsSectionProps) {
  const searchParams = useSearchParams();
  const shouldAutoOpen = autoOpen || searchParams?.get("comments") === "open";

  const [isOpen, setIsOpen] = React.useState(shouldAutoOpen);
  const [comments, setComments] = React.useState<CommentItem[]>([]);
  const [commentCount, setCommentCount] = React.useState(initialCommentCount);
  const [isDisabled, setIsDisabled] = React.useState(initialDisabled);
  const [isAdminLocked] = React.useState(initialAdminLocked);
  const [globalEnabled, setGlobalEnabled] = React.useState(true);

  // Lazy loading state
  const [hasLoaded, setHasLoaded] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);

  // Composer state
  const [bodyText, setBodyText] = React.useState("");
  const [containsSpoilers, setContainsSpoilers] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  // Owner toggle state
  const [isTogglingDisabled, setIsTogglingDisabled] = React.useState(false);

  // Deletion modal state
  const [deletingComment, setDeletingComment] =
    React.useState<CommentItem | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Report modal state
  const [reportingCommentId, setReportingCommentId] = React.useState<
    string | null
  >(null);

  const isOwner = currentUser?.id && targetOwnerId === currentUser.id;

  const loadInitialComments = React.useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await loadCommentsAction({
        targetType,
        targetId,
      });

      if (res.success && res.data) {
        setComments(res.data.items);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
        setCommentCount(res.data.totalCount);
        setIsDisabled(res.data.commentsDisabled);
        setHasLoaded(true);
      } else {
        setLoadError(res.error || "Failed to load comments.");
        if (res.error?.includes("disabled across the platform")) {
          setGlobalEnabled(false);
        }
      }
    } catch {
      setLoadError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [targetType, targetId]);

  const handleToggleOpen = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen && !hasLoaded && !isLoading) {
      loadInitialComments();
    }
  };

  // Auto-open if linked from notification (?comments=open)
  React.useEffect(() => {
    if (shouldAutoOpen && !hasLoaded) {
      let isMounted = true;
      Promise.resolve().then(() => {
        if (!isMounted) return;
        loadInitialComments();
      });
      return () => {
        isMounted = false;
      };
    }
  }, [shouldAutoOpen, hasLoaded, loadInitialComments]);

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const res = await loadCommentsAction({
        targetType,
        targetId,
        cursor: nextCursor,
      });

      if (res.success && res.data) {
        setComments((prev) => [...prev, ...res.data!.items]);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } catch {
      // Keep existing comments on error
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleToggleDisabled = async () => {
    if (isTogglingDisabled) return;
    setIsTogglingDisabled(true);
    try {
      const nextState = !isDisabled;
      const res = await toggleCommentsDisabledAction({
        targetType,
        targetId,
        disabled: nextState,
      });

      if (res.success && res.data) {
        setIsDisabled(res.data.disabled);
      }
    } finally {
      setIsTogglingDisabled(false);
    }
  };

  const handleCreateComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = bodyText.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await createCommentAction({
        targetType,
        targetId,
        body: trimmed,
        containsSpoilers,
      });

      if (res.success && res.data) {
        const newComment: CommentItem = {
          id: res.data.commentId,
          reviewId: targetType === "review" ? targetId : null,
          collectionId: targetType === "collection" ? targetId : null,
          author: {
            id: currentUser?.id || "me",
            username: currentUser?.username || "user",
            displayName: currentUser?.displayName || null,
            avatarColor: currentUser?.avatarColor || "text-primary",
          },
          parentId: null,
          body: trimmed,
          containsSpoilers,
          deletedAt: null,
          isDeleted: false,
          isBlocked: false,
          replyCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        setComments((prev) => [newComment, ...prev]);
        const nextCount = commentCount + 1;
        setCommentCount(nextCount);
        onCommentCountChange?.(nextCount);
        setBodyText("");
        setContainsSpoilers(false);
      } else {
        setSubmitError(res.error || "Failed to post comment.");
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to post comment."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingComment || isDeleting) return;
    setIsDeleting(true);

    try {
      const res = await deleteCommentAction({
        commentId: deletingComment.id,
      });

      if (res.success && res.data) {
        if (res.data.tombstoned) {
          // Top-level with replies soft-deletes
          setComments((prev) =>
            prev.map((c) =>
              c.id === deletingComment.id
                ? {
                    ...c,
                    isDeleted: true,
                    body: "Comment deleted",
                    author: {
                      id: c.author.id,
                      username: "",
                      displayName: "",
                      avatarColor: "text-muted",
                    },
                  }
                : c
            )
          );
        } else {
          // Hard deleted from top-level list
          setComments((prev) =>
            prev.filter((c) => c.id !== deletingComment.id)
          );
        }

        const nextCount = Math.max(0, commentCount - 1);
        setCommentCount(nextCount);
        onCommentCountChange?.(nextCount);
        setDeletingComment(null);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const composerState = resolveCommentSectionState({
    isLoggedIn: Boolean(currentUser),
    isSuspended: Boolean(currentUser?.isSuspended),
    globalEnabled,
    adminLocked: isAdminLocked,
    ownerDisabled: isDisabled,
  });

  const { remaining, isOverLimit, canSubmit } = computeCommentRemaining(
    bodyText.trim().length,
    500
  );

  return (
    <div className={cn("border-border/60 border-t pt-3", className)}>
      {/* 1. Header Trigger Row */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleToggleOpen}
          aria-expanded={isOpen}
          aria-label={`${isOpen ? "Collapse" : "Expand"} comments (${commentCount})`}
          className="hover:bg-surface-2 text-text-secondary hover:text-text focus-visible:ring-ring flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <MessageSquare className="h-4 w-4" />
          <span>
            {commentCount} {commentCount === 1 ? "comment" : "comments"}
          </span>
          {isOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {/* Owner Discussion Toggle & Admin Badge */}
        <div className="flex items-center gap-2">
          {isAdminLocked && (
            <span className="bg-surface border-border/80 text-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium">
              <Lock className="h-3 w-3" />
              Locked by moderator
            </span>
          )}

          {isOwner && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isTogglingDisabled}
              onClick={handleToggleDisabled}
              className="text-muted hover:text-text min-h-[44px] px-3 text-xs"
            >
              {isTogglingDisabled ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 motion-safe:animate-spin" />
              ) : null}
              {isDisabled ? "Turn comments on" : "Turn comments off"}
            </Button>
          )}
        </div>
      </div>

      {/* 2. Expanded Content Area */}
      {isOpen && (
        <div className="mt-4 space-y-4">
          {/* Composer or State Notice */}
          <div className="border-border bg-surface-2 rounded-xl border p-3.5 sm:p-4">
            {composerState === "global_paused" && (
              <div className="text-muted flex items-center gap-2.5 text-xs">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Comments are paused right now across the platform.</span>
              </div>
            )}

            {composerState === "admin_locked" && (
              <div className="text-muted flex items-center gap-2.5 text-xs">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  Comments on this discussion have been locked by a moderator.
                </span>
              </div>
            )}

            {composerState === "owner_disabled" && (
              <div className="text-muted flex items-center gap-2.5 text-xs">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>The author turned comments off for this post.</span>
              </div>
            )}

            {composerState === "login_required" && (
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-muted">
                  Join the discussion to leave a comment.
                </span>
                <Link
                  href="/login"
                  className="bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-ring inline-flex min-h-[44px] items-center rounded-full px-4 font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  Log in to comment
                </Link>
              </div>
            )}

            {composerState === "suspended" && (
              <div className="text-destructive flex items-center gap-2 text-xs">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>Account suspended. You cannot post comments.</span>
              </div>
            )}

            {composerState === "active" && (
              <form onSubmit={handleCreateComment} className="space-y-3">
                <label
                  htmlFor={`comment-composer-${targetId}`}
                  className="font-heading text-text block text-xs font-semibold"
                >
                  Leave a comment
                </label>

                <textarea
                  id={`comment-composer-${targetId}`}
                  rows={3}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder="Share your thoughts (plain text, max 500 characters)..."
                  className="border-border bg-surface text-text placeholder:text-muted focus-visible:ring-ring w-full resize-y rounded-xl border p-3 text-xs focus-visible:ring-2 focus-visible:outline-none"
                />

                {submitError && (
                  <p className="text-destructive text-[11px] font-medium">
                    {submitError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {/* Spoilers & Counter */}
                  <div className="flex items-center gap-4">
                    <label className="text-text hover:text-text/80 flex min-h-[44px] cursor-pointer items-center gap-1.5 text-xs select-none">
                      <input
                        type="checkbox"
                        checked={containsSpoilers}
                        onChange={(e) => setContainsSpoilers(e.target.checked)}
                        className="accent-primary h-4 w-4 rounded"
                      />
                      <span>Contains spoilers</span>
                    </label>

                    <span
                      className={cn(
                        "font-mono text-[11px]",
                        isOverLimit
                          ? "text-destructive font-bold"
                          : "text-muted"
                      )}
                    >
                      {remaining} / 500
                    </span>
                  </div>

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!canSubmit || isSubmitting}
                    className="bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-ring min-h-[44px] rounded-full px-5 text-xs font-semibold focus-visible:ring-2 focus-visible:outline-none"
                  >
                    {isSubmitting ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 motion-safe:animate-spin" />
                    ) : (
                      <Send className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    Post Comment
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Comment Thread List */}
          {isLoading && !hasLoaded ? (
            <div className="space-y-3 py-4">
              <div className="border-border bg-surface-2 h-20 w-full rounded-xl border motion-safe:animate-pulse" />
              <div className="border-border bg-surface-2 h-20 w-full rounded-xl border motion-safe:animate-pulse" />
            </div>
          ) : loadError ? (
            <div className="border-border bg-surface-2 space-y-2 rounded-xl border p-4 text-center">
              <p className="text-destructive text-xs font-semibold">
                {loadError}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={loadInitialComments}
                className="min-h-[44px] px-4 text-xs"
              >
                Retry
              </Button>
            </div>
          ) : comments.length === 0 ? (
            <div className="border-border/60 rounded-xl border border-dashed py-8 text-center">
              <MessageSquare className="text-muted/40 mx-auto mb-2 h-6 w-6" />
              <p className="text-muted text-xs">
                No comments yet. Be the first to start the discussion!
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {comments.map((comment) => (
                <CommentCard
                  key={comment.id}
                  comment={comment}
                  targetType={targetType}
                  targetId={targetId}
                  targetOwnerId={targetOwnerId}
                  currentUser={currentUser}
                  onDelete={() => setDeletingComment(comment)}
                  onReport={() => setReportingCommentId(comment.id)}
                  onReplyCreated={() => {
                    setComments((prev) =>
                      prev.map((c) =>
                        c.id === comment.id
                          ? { ...c, replyCount: c.replyCount + 1 }
                          : c
                      )
                    );
                    const nextCount = commentCount + 1;
                    setCommentCount(nextCount);
                    onCommentCountChange?.(nextCount);
                  }}
                  onReplyDeleted={() => {
                    setComments((prev) =>
                      prev.map((c) =>
                        c.id === comment.id
                          ? { ...c, replyCount: Math.max(0, c.replyCount - 1) }
                          : c
                      )
                    );
                    const nextCount = Math.max(0, commentCount - 1);
                    setCommentCount(nextCount);
                    onCommentCountChange?.(nextCount);
                  }}
                />
              ))}

              {/* Load More Button */}
              {hasMore && (
                <div className="pt-2 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isLoadingMore}
                    onClick={handleLoadMore}
                    className="border-border hover:bg-surface-2 focus-visible:ring-ring min-h-[44px] rounded-full px-5 text-xs font-semibold focus-visible:ring-2 focus-visible:outline-none"
                  >
                    {isLoadingMore ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 motion-safe:animate-spin" />
                    ) : null}
                    Load more comments
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingComment)}
        onOpenChange={(open) => {
          if (!open) setDeletingComment(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-text text-base font-bold">
              Delete Comment?
            </DialogTitle>
            <DialogDescription className="text-muted text-xs">
              {deletingComment?.replyCount && deletingComment.replyCount > 0
                ? "This comment has active replies. It will be displayed as 'Comment deleted' to preserve the conversation thread."
                : "This comment will be permanently removed. This action cannot be undone."}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="mt-4 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeletingComment(null)}
              className="min-h-[44px] px-4 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="min-h-[44px] px-4 text-xs font-semibold"
            >
              {isDeleting ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 motion-safe:animate-spin" />
              ) : null}
              Confirm Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Report Modal */}
      {reportingCommentId && (
        <ReportDialog
          isOpen={Boolean(reportingCommentId)}
          onOpenChange={(open) => {
            if (!open) setReportingCommentId(null);
          }}
          targetType="comment"
          targetId={reportingCommentId}
          targetLabel="Comment"
        />
      )}
    </div>
  );
}

interface CommentCardProps {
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

function CommentCard({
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
        <form
          onSubmit={handleCreateReply}
          className="border-border bg-surface-2 mt-3 space-y-2 rounded-xl border p-3"
        >
          <label
            htmlFor={`reply-input-${comment.id}`}
            className="font-heading text-text block text-[11px] font-semibold"
          >
            Reply to @{comment.author.username}
          </label>

          <textarea
            id={`reply-input-${comment.id}`}
            rows={2}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Write your reply (max 500 characters)..."
            className="border-border bg-surface text-text placeholder:text-muted focus-visible:ring-ring w-full resize-y rounded-lg border p-2 text-xs focus-visible:ring-2 focus-visible:outline-none"
          />

          {replyError && (
            <p className="text-destructive text-[11px] font-medium">
              {replyError}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="text-text flex min-h-[44px] cursor-pointer items-center gap-1.5 text-[11px] select-none">
              <input
                type="checkbox"
                checked={replySpoilers}
                onChange={(e) => setReplySpoilers(e.target.checked)}
                className="accent-primary h-3.5 w-3.5 rounded"
              />
              <span>Contains spoilers</span>
            </label>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsReplying(false)}
                className="min-h-[44px] px-3 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={!replyText.trim() || isSubmittingReply}
                className="bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-ring min-h-[44px] rounded-full px-4 text-xs font-semibold focus-visible:ring-2 focus-visible:outline-none"
              >
                {isSubmittingReply ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 motion-safe:animate-spin" />
                ) : (
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                )}
                Reply
              </Button>
            </div>
          </div>
        </form>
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

interface ReplyItemViewProps {
  reply: CommentItem;
  currentUser?: {
    id: string;
    username: string;
    role?: string;
  } | null;
  isTargetOwner: boolean;
  isAdmin: boolean;
  isDeleting: boolean;
  onDelete: () => void;
}

function ReplyItemView({
  reply,
  currentUser,
  isTargetOwner,
  isAdmin,
  isDeleting,
  onDelete,
}: ReplyItemViewProps) {
  const [isSpoilerRevealed, setIsSpoilerRevealed] = React.useState(false);

  const isAuthor = currentUser?.id === reply.author.id;
  const canDelete = isAuthor || isTargetOwner || isAdmin;

  if (reply.isDeleted) {
    return (
      <div className="border-border/40 bg-surface/30 text-muted rounded-lg border p-2 text-xs italic">
        <span>Comment deleted</span>
      </div>
    );
  }

  return (
    <div className="border-border/60 bg-surface-2/60 rounded-xl border p-3 text-xs">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserAvatar
            username={reply.author.username}
            avatarColor={reply.author.avatarColor}
            size="sm"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-heading text-text text-xs font-bold">
                {reply.author.displayName || reply.author.username}
              </span>
              <span className="text-muted text-[10px]">
                @{reply.author.username}
              </span>
            </div>
            <span className="text-muted block text-[10px]">
              {formatCommentRelativeTime(reply.createdAt)}
            </span>
          </div>
        </div>

        {canDelete && (
          <button
            type="button"
            disabled={isDeleting}
            onClick={onDelete}
            aria-label="Delete reply"
            className="text-muted hover:text-destructive focus-visible:ring-ring flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded p-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            {isDeleting ? (
              <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Body */}
      <div className="mt-1.5">
        {reply.containsSpoilers && !isSpoilerRevealed ? (
          <div className="relative overflow-hidden rounded">
            <p className="text-text/20 break-words whitespace-pre-wrap blur-sm filter select-none">
              {reply.body}
            </p>
            <div className="bg-surface-2/80 absolute inset-0 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setIsSpoilerRevealed(true)}
                className="bg-surface hover:bg-elevated border-border text-text focus-visible:ring-ring flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <Eye className="h-3 w-3" />
                <span>Show spoiler</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-0.5">
            <p className="text-text leading-relaxed break-words whitespace-pre-wrap">
              {reply.body}
            </p>
            {reply.containsSpoilers && (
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
    </div>
  );
}
