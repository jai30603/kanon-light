"use client";

import * as React from "react";
import { Send, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { computeCommentRemaining } from "@/features/comments/ui-helpers";

export interface CommentComposerProps {
  targetId: string;
  bodyText: string;
  setBodyText: (val: string) => void;
  containsSpoilers: boolean;
  setContainsSpoilers: (val: boolean) => void;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmit: (e: React.FormEvent) => void;
}

export function CommentComposer({
  targetId,
  bodyText,
  setBodyText,
  containsSpoilers,
  setContainsSpoilers,
  isSubmitting,
  submitError,
  onSubmit,
}: CommentComposerProps) {
  const { remaining, isOverLimit, canSubmit } = computeCommentRemaining(
    bodyText.trim().length
  );

  return (
    <form onSubmit={onSubmit} className="space-y-3">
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
        className="border-border bg-surface text-text placeholder:text-muted focus-visible:ring-ring w-full resize-y rounded-xl border p-3 text-base focus-visible:ring-2 focus-visible:outline-none md:text-sm"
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
              isOverLimit ? "text-destructive font-bold" : "text-muted"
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
  );
}

export interface ReplyComposerProps {
  parentId: string;
  replyToUsername: string;
  replyText: string;
  setReplyText: (val: string) => void;
  replySpoilers: boolean;
  setReplySpoilers: (val: boolean) => void;
  isSubmittingReply: boolean;
  replyError: string | null;
  onCancel: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ReplyComposer({
  parentId,
  replyToUsername,
  replyText,
  setReplyText,
  replySpoilers,
  setReplySpoilers,
  isSubmittingReply,
  replyError,
  onCancel,
  onSubmit,
}: ReplyComposerProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="border-border bg-surface-2 mt-3 space-y-2 rounded-xl border p-3"
    >
      <div className="flex items-center justify-between">
        <label
          htmlFor={`reply-input-${parentId}`}
          className="font-heading text-text block text-[11px] font-semibold"
        >
          Replying to <span className="text-accent-fg">@{replyToUsername}</span>
        </label>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel reply"
          className="text-muted hover:text-text focus-visible:ring-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded text-xs transition-colors focus-visible:ring-1 focus-visible:outline-none"
        >
          ✕
        </button>
      </div>

      <textarea
        id={`reply-input-${parentId}`}
        rows={2}
        value={replyText}
        onChange={(e) => setReplyText(e.target.value)}
        placeholder="Write your reply (max 500 characters)..."
        className="border-border bg-surface text-text placeholder:text-muted focus-visible:ring-ring w-full resize-y rounded-lg border p-2 text-base focus-visible:ring-2 focus-visible:outline-none md:text-sm"
      />

      {replyError && (
        <p className="text-destructive text-[11px] font-medium">{replyError}</p>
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
            onClick={onCancel}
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
  );
}
