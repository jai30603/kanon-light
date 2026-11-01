"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReportDialog } from "@/components/reports/report-dialog";
import { CommentItem } from "@/features/comments/queries";
import {
  createCommentAction,
  deleteCommentAction,
  loadCommentsAction,
  loadCommentContextAction,
  toggleCommentsDisabledAction,
} from "@/features/comments/actions";
import { resolveCommentSectionState } from "@/features/comments/ui-helpers";
import { validateDeepLinkParam } from "@/lib/validation/deep-links";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { CommentComposer } from "./comment-composer";
import { CommentCard } from "./comment-card";
import {
  CommentStateNotice,
  CommentsLoadingSkeleton,
  CommentsEmptyState,
  DeleteCommentDialog,
  CommentSectionHeader,
} from "./comment-states";

export interface CommentsSectionProps {
  targetType: "review" | "collection";
  targetId: string;
  targetOwnerId?: string | null;
  initialCommentCount: number;
  initialComments?: CommentItem[];
  initialNextCursor?: string | null;
  initialHasMore?: boolean;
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
  initialComments,
  initialNextCursor = null,
  initialHasMore = false,
  commentsDisabled: initialDisabled = false,
  commentsAdminLocked: initialAdminLocked = false,
  autoOpen = false,
  currentUser,
  onCommentCountChange,
  className,
}: CommentsSectionProps) {
  const { requireAuth } = useRequireAuth();
  const searchParams = useSearchParams();
  const shouldAutoOpen =
    autoOpen ||
    searchParams?.get("comments") === "open" ||
    (initialComments !== undefined && initialComments.length > 0);
  const targetedCommentId = validateDeepLinkParam(searchParams?.get("comment"));

  const [isOpen, setIsOpen] = React.useState(shouldAutoOpen);
  const [comments, setComments] = React.useState<CommentItem[]>(
    initialComments ?? []
  );
  const [pinnedThreadId, setPinnedThreadId] = React.useState<string | null>(
    null
  );
  const [pinnedReplies, setPinnedReplies] = React.useState<CommentItem[]>([]);
  const [highlightId, setHighlightId] = React.useState<string | null>(null);
  const hasScrolledTargetRef = React.useRef(false);

  const [commentCount, setCommentCount] = React.useState(initialCommentCount);
  const [isDisabled, setIsDisabled] = React.useState(initialDisabled);
  const [isAdminLocked] = React.useState(initialAdminLocked);
  const [globalEnabled, setGlobalEnabled] = React.useState(true);

  // Lazy loading state (pre-initialized to loaded if server provided initial comments)
  const [hasLoaded, setHasLoaded] = React.useState(
    initialComments !== undefined && !targetedCommentId
  );
  const [isLoading, setIsLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [nextCursor, setNextCursor] = React.useState<string | null>(
    initialNextCursor
  );
  const [hasMore, setHasMore] = React.useState(initialHasMore);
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
      let pinnedThread: CommentItem | null = null;
      if (targetedCommentId) {
        const contextRes = await loadCommentContextAction({
          targetType,
          targetId,
          commentId: targetedCommentId,
        });
        if (contextRes.success && contextRes.data) {
          pinnedThread = contextRes.data.thread;
          setPinnedThreadId(contextRes.data.thread.id);
          setPinnedReplies(contextRes.data.replies);
          setHighlightId(contextRes.data.highlightId);
        }
      }

      const res = await loadCommentsAction({
        targetType,
        targetId,
      });

      if (res.success && res.data) {
        if (pinnedThread) {
          const deduplicated = res.data.items.filter(
            (c) => c.id !== pinnedThread!.id
          );
          setComments([pinnedThread, ...deduplicated]);
        } else {
          setComments(res.data.items);
        }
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
  }, [targetType, targetId, targetedCommentId]);

  const handleToggleOpen = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen && !hasLoaded && !isLoading) {
      loadInitialComments();
    }
  };

  React.useEffect(() => {
    if (shouldAutoOpen && !hasLoaded && !isLoading) {
      Promise.resolve().then(() => {
        loadInitialComments();
      });
    }
  }, [shouldAutoOpen, hasLoaded, isLoading, loadInitialComments]);

  React.useEffect(() => {
    if (highlightId && hasLoaded && !hasScrolledTargetRef.current) {
      hasScrolledTargetRef.current = true;
      const timer = setTimeout(() => {
        const el = document.getElementById(`comment-${highlightId}`);
        if (el) {
          const prefersReduced =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          el.scrollIntoView({
            behavior: prefersReduced ? "auto" : "smooth",
            block: "center",
          });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [highlightId, hasLoaded]);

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
        const deduplicated = pinnedThreadId
          ? res.data.items.filter((c) => c.id !== pinnedThreadId)
          : res.data.items;
        setComments((prev) => [...prev, ...deduplicated]);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } finally {
      setIsLoadingMore(false);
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
        setBodyText("");
        setContainsSpoilers(false);
        const nextCount = commentCount + 1;
        setCommentCount(nextCount);
        onCommentCountChange?.(nextCount);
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
      if (res.success) {
        if (deletingComment.replyCount > 0) {
          // Tombstone
          setComments((prev) =>
            prev.map((c) =>
              c.id === deletingComment.id
                ? {
                    ...c,
                    isDeleted: true,
                    body: "",
                    author: {
                      id: "",
                      username: "",
                      displayName: "",
                      avatarColor: "text-muted",
                    },
                  }
                : c
            )
          );
        } else {
          // Hard delete from list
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

  const handleToggleDisabled = async () => {
    if (isTogglingDisabled) return;
    setIsTogglingDisabled(true);
    const nextDisabled = !isDisabled;
    try {
      const res = await toggleCommentsDisabledAction({
        targetType,
        targetId,
        disabled: nextDisabled,
      });
      if (res.success) {
        setIsDisabled(nextDisabled);
      }
    } finally {
      setIsTogglingDisabled(false);
    }
  };

  const composerState = resolveCommentSectionState({
    isLoggedIn: Boolean(currentUser),
    isSuspended: Boolean(currentUser?.isSuspended),
    globalEnabled,
    adminLocked: isAdminLocked,
    ownerDisabled: isDisabled,
  });

  return (
    <div className={className}>
      {/* 1. Header Trigger Row */}
      <CommentSectionHeader
        isOpen={isOpen}
        onToggleOpen={handleToggleOpen}
        commentCount={commentCount}
        isAdminLocked={isAdminLocked}
        isOwner={Boolean(isOwner)}
        isDisabled={isDisabled}
        isTogglingDisabled={isTogglingDisabled}
        onToggleDisabled={handleToggleDisabled}
      />

      {/* 2. Expanded Content Area */}
      {isOpen && (
        <div className="mt-4 space-y-4">
          {/* Composer or State Notice */}
          <div className="border-border bg-surface-2 rounded-xl border p-3.5 sm:p-4">
            {composerState !== "active" ? (
              <CommentStateNotice state={composerState} />
            ) : (
              <CommentComposer
                targetId={targetId}
                bodyText={bodyText}
                setBodyText={setBodyText}
                containsSpoilers={containsSpoilers}
                setContainsSpoilers={setContainsSpoilers}
                isSubmitting={isSubmitting}
                submitError={submitError}
                onSubmit={handleCreateComment}
              />
            )}
          </div>

          {/* Comment Thread List */}
          {isLoading && !hasLoaded ? (
            <CommentsLoadingSkeleton />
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
            <CommentsEmptyState />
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
                  initialReplies={
                    comment.id === pinnedThreadId ? pinnedReplies : undefined
                  }
                  highlightId={highlightId}
                  onDelete={() => setDeletingComment(comment)}
                  onReport={() =>
                    requireAuth(() => setReportingCommentId(comment.id))
                  }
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
      <DeleteCommentDialog
        comment={deletingComment}
        isDeleting={isDeleting}
        onClose={() => setDeletingComment(null)}
        onConfirm={handleConfirmDelete}
      />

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
