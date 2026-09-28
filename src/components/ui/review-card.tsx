"use client";

import * as React from "react";
import Link from "next/link";
import { MockReview } from "@/lib/mock/data";
import { UserAvatar } from "@/components/ui/avatar";
import { VERDICT_CONFIG } from "@/lib/verdict-config";
import { Heart, MessageSquare, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ReviewCardProps {
  review: MockReview;
  showTitleLink?: boolean;
  className?: string;
}

export function ReviewCard({
  review,
  showTitleLink = false,
  className,
}: ReviewCardProps) {
  const [isSpoilerHidden, setIsSpoilerHidden] = React.useState(
    review.isSpoiler
  );
  const [liked, setLiked] = React.useState(false);
  const [likesCount, setLikesCount] = React.useState(review.likes);

  const verdictOption = VERDICT_CONFIG[review.verdict];

  const handleLike = () => {
    if (liked) {
      setLiked(false);
      setLikesCount((prev) => prev - 1);
    } else {
      setLiked(true);
      setLikesCount((prev) => prev + 1);
    }
  };

  return (
    <div
      className={cn(
        "border-border bg-surface space-y-3.5 rounded-[var(--radius-card)] border p-4 transition-colors sm:p-5",
        className
      )}
    >
      {/* Header: User Profile + Verdict Badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href={`/u/${review.username}`}
            className="group flex items-center gap-2.5 focus:outline-none"
          >
            <UserAvatar
              name={review.displayName}
              initials={review.userInitials}
              size="sm"
            />
            <div className="flex min-w-0 flex-col">
              <span className="text-text group-hover:text-primary truncate text-xs font-semibold transition-colors">
                {review.displayName}
              </span>
              <span className="text-muted truncate font-mono text-[11px]">
                @{review.username} • {review.createdAt}
              </span>
            </div>
          </Link>
        </div>

        {/* Verdict Badge */}
        <div
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-button)] border px-2.5 py-1 text-xs font-semibold tracking-wide",
            verdictOption.bgClass,
            verdictOption.borderClass,
            verdictOption.textClass
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          <span>{verdictOption.label}</span>
        </div>
      </div>

      {/* Optional Title Context */}
      {showTitleLink && (
        <div className="text-text-secondary border-border border-l-2 py-0.5 pl-2 text-xs">
          Review for{" "}
          <Link
            href={`/title/${review.titleSlug}`}
            className="text-text hover:text-primary font-medium transition-colors"
          >
            {review.titleName}
          </Link>
        </div>
      )}

      {/* Review Content & Spoiler Handling */}
      <div className="relative">
        {review.isSpoiler && (
          <div className="border-border/40 mb-2 flex items-center justify-between gap-2 border-b pb-1.5">
            <span className="text-amber inline-flex items-center gap-1 text-[11px] font-medium">
              <AlertTriangle className="h-3.5 w-3.5" />
              Contains Story Spoilers
            </span>
            <button
              type="button"
              onClick={() => setIsSpoilerHidden(!isSpoilerHidden)}
              className="text-text-secondary hover:text-text inline-flex cursor-pointer items-center gap-1 font-mono text-[11px]"
            >
              {isSpoilerHidden ? (
                <>
                  <Eye className="h-3 w-3" /> Reveal
                </>
              ) : (
                <>
                  <EyeOff className="h-3 w-3" /> Hide
                </>
              )}
            </button>
          </div>
        )}

        <div
          className={cn(
            "text-text-secondary text-xs leading-relaxed transition-all sm:text-sm",
            isSpoilerHidden &&
              "pointer-events-none opacity-40 blur-sm select-none"
          )}
        >
          <p>{review.content}</p>
        </div>
      </div>

      {/* Actions: Likes & Replies */}
      <div className="text-muted border-border/40 flex items-center gap-4 border-t pt-1 text-xs">
        <button
          type="button"
          onClick={handleLike}
          className={cn(
            "inline-flex cursor-pointer items-center gap-1.5 transition-colors",
            liked ? "text-rose font-medium" : "hover:text-text"
          )}
        >
          <Heart
            className={cn("h-3.5 w-3.5", liked && "fill-rose text-rose")}
          />
          <span className="font-mono">{likesCount}</span>
        </button>

        <div className="inline-flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5" />
          <span className="font-mono">{review.replies}</span>
        </div>
      </div>
    </div>
  );
}
