"use client";

import {
  AlertCircle,
  Lock,
  ShieldAlert,
  MessageSquare,
  Loader2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { CommentSectionComposerState } from "@/features/comments/ui-helpers";

interface CommentStateNoticeProps {
  state: Exclude<CommentSectionComposerState, "active">;
}

export function CommentStateNotice({ state }: CommentStateNoticeProps) {
  const { openAuthDialog } = useRequireAuth();

  if (state === "global_paused") {
    return (
      <div className="text-muted flex items-center gap-2.5 text-xs">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>Comments are paused right now across the platform.</span>
      </div>
    );
  }

  if (state === "admin_locked") {
    return (
      <div className="text-muted flex items-center gap-2.5 text-xs">
        <Lock className="h-4 w-4 shrink-0" />
        <span>
          Comments on this discussion have been locked by a moderator.
        </span>
      </div>
    );
  }

  if (state === "owner_disabled") {
    return (
      <div className="text-muted flex items-center gap-2.5 text-xs">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>The author turned comments off for this post.</span>
      </div>
    );
  }

  if (state === "login_required") {
    return (
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-muted">
          Join the discussion to leave a comment.
        </span>
        <button
          type="button"
          onClick={() => openAuthDialog()}
          className="bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-ring inline-flex min-h-[44px] cursor-pointer items-center rounded-full px-4 font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          Log in to comment
        </button>
      </div>
    );
  }

  if (state === "suspended") {
    return (
      <div className="text-destructive flex items-center gap-2 text-xs">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>Account suspended. You cannot post comments.</span>
      </div>
    );
  }

  return null;
}

export function CommentsLoadingSkeleton() {
  return (
    <div className="space-y-3 py-4">
      <div className="border-border bg-surface-2 h-20 w-full rounded-xl border motion-safe:animate-pulse" />
      <div className="border-border bg-surface-2 h-20 w-full rounded-xl border motion-safe:animate-pulse" />
    </div>
  );
}

export function CommentsEmptyState() {
  return (
    <div className="border-border/60 rounded-xl border border-dashed py-8 text-center">
      <MessageSquare className="text-muted/40 mx-auto mb-2 h-6 w-6" />
      <p className="text-muted text-xs">
        No comments yet. Be the first to start the discussion!
      </p>
    </div>
  );
}

export interface CommentSectionHeaderProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  commentCount: number;
  isAdminLocked: boolean;
  isOwner: boolean;
  isDisabled: boolean;
  isTogglingDisabled: boolean;
  onToggleDisabled: () => void;
}

export function CommentSectionHeader({
  isOpen,
  onToggleOpen,
  commentCount,
  isAdminLocked,
  isOwner,
  isDisabled,
  isTogglingDisabled,
  onToggleDisabled,
}: CommentSectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
      <button
        type="button"
        onClick={onToggleOpen}
        className="text-muted hover:text-text focus-visible:ring-ring flex min-h-[44px] cursor-pointer items-center gap-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <MessageSquare className="h-4 w-4" />
        <span>
          {commentCount === 0
            ? "0 comments"
            : `${commentCount} ${commentCount === 1 ? "comment" : "comments"}`}
        </span>
        {isOpen ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" />
        )}
      </button>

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
            onClick={onToggleDisabled}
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
  );
}

export interface DeleteCommentDialogProps {
  comment: { replyCount?: number } | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteCommentDialog({
  comment,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteCommentDialogProps) {
  return (
    <Dialog
      open={Boolean(comment)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-text text-base font-bold">
            Delete Comment?
          </DialogTitle>
          <DialogDescription className="text-muted text-xs">
            {comment?.replyCount && comment.replyCount > 0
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
            onClick={onClose}
            className="min-h-[44px] px-4 text-xs"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            disabled={isDeleting}
            onClick={onConfirm}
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
  );
}
