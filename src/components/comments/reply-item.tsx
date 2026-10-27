"use client";

import * as React from "react";
import { Eye, EyeOff, Loader2, Trash2 } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import { CommentItem } from "@/features/comments/queries";
import { formatCommentRelativeTime } from "@/features/comments/ui-helpers";

export interface ReplyItemViewProps {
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

export function ReplyItemView({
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
