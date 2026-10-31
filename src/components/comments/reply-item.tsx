"use client";

import * as React from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, Trash2, CornerDownRight } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import { CommentItem } from "@/features/comments/queries";
import { formatCommentRelativeTime } from "@/features/comments/ui-helpers";
import { cn } from "@/lib/utils";

export interface ReplyItemViewProps {
  reply: CommentItem;
  currentUser?: {
    id: string;
    username: string;
    role?: string;
    isSuspended?: boolean;
  } | null;
  isTargetOwner: boolean;
  isAdmin: boolean;
  isDeleting: boolean;
  isHighlighted?: boolean;
  onDelete: () => void;
  onReply?: (reply: CommentItem) => void;
}

export function ReplyItemView({
  reply,
  currentUser,
  isTargetOwner,
  isAdmin,
  isDeleting,
  isHighlighted = false,
  onDelete,
  onReply,
}: ReplyItemViewProps) {
  const [isSpoilerRevealed, setIsSpoilerRevealed] = React.useState(false);

  const isAuthor = currentUser?.id === reply.author.id;
  const canDelete = isAuthor || isTargetOwner || isAdmin;

  if (reply.isDeleted) {
    return (
      <div
        id={`comment-${reply.id}`}
        className="border-border/40 bg-surface/30 text-muted rounded-lg border p-2 text-xs italic"
      >
        <span>Comment deleted</span>
      </div>
    );
  }

  if (reply.isSuspended) {
    return (
      <div
        id={`comment-${reply.id}`}
        className="border-border/40 bg-surface/30 text-muted rounded-lg border p-2 text-xs italic"
      >
        <span>Comment from a suspended user</span>
      </div>
    );
  }

  return (
    <div
      id={`comment-${reply.id}`}
      className={cn(
        "border-border/60 bg-surface-2/60 rounded-xl border p-3 text-xs transition-colors",
        isHighlighted && "ring-accent-fg/70 rounded-xl ring-2"
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserAvatar
            username={reply.author.username || "user"}
            avatarColor={reply.author.avatarColor}
            size="sm"
          />
          <div>
            <div className="flex items-center gap-1.5">
              {reply.author.username ? (
                <>
                  <span className="font-heading text-text text-xs font-bold">
                    {reply.author.displayName || reply.author.username}
                  </span>
                  <span className="text-muted text-[10px]">
                    @{reply.author.username}
                  </span>
                </>
              ) : (
                <span className="text-muted text-xs font-medium">
                  Suspended user
                </span>
              )}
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
              {reply.replyToUsername ? (
                <span className="text-accent-fg mr-1.5 font-semibold">
                  @{reply.replyToUsername}
                </span>
              ) : null}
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
              {reply.replyToUsername ? (
                <Link
                  href={`/u/${reply.replyToUsername}`}
                  className="text-accent-fg focus-visible:ring-ring mr-1.5 rounded font-semibold hover:underline focus-visible:ring-1 focus-visible:outline-none"
                >
                  @{reply.replyToUsername}
                </Link>
              ) : null}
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

      {/* Reply Action */}
      {currentUser && !currentUser.isSuspended && onReply && (
        <div className="border-border/40 mt-2 border-t pt-1">
          <button
            type="button"
            onClick={() => onReply(reply)}
            aria-label={`Reply to @${reply.author.username}`}
            className="text-muted hover:text-accent-fg focus-visible:ring-ring flex min-h-[44px] cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <CornerDownRight className="h-3 w-3" />
            <span>Reply</span>
          </button>
        </div>
      )}
    </div>
  );
}
