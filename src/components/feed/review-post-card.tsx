"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { TypeBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { VERDICT_CONFIG, type VerdictLevel } from "@/lib/verdict-config";
import { FeedPost } from "@/features/feed/queries";
import { toggleReviewLikeAction } from "@/features/reviews/actions";
import { Heart, Eye, EyeOff, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ReviewPostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
}

function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - new Date(date).getTime();
  const diffMins = Math.floor(diffMs / (60 * 1000));
  const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
  const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function ReviewPostCard({ post, currentUserId }: ReviewPostCardProps) {
  const review = post.review;

  const [hasLiked, setHasLiked] = React.useState(
    review?.viewerHasLiked ?? false
  );
  const [likeCount, setLikeCount] = React.useState(review?.likeCount ?? 0);
  const [isLiking, setIsLiking] = React.useState(false);
  const [revealSpoiler, setRevealSpoiler] = React.useState(
    !(review?.containsSpoilers ?? false)
  );

  if (!review) return null;

  const verdictOption =
    VERDICT_CONFIG[review.verdict as VerdictLevel] || VERDICT_CONFIG[2];

  const handleLikeToggle = async () => {
    if (!currentUserId || isLiking) return;

    setIsLiking(true);
    // Optimistic update
    const nextLiked = !hasLiked;
    setHasLiked(nextLiked);
    setLikeCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));

    try {
      const res = await toggleReviewLikeAction({ reviewId: review.id });
      if (res.success && res.data) {
        setHasLiked(res.data.liked);
        setLikeCount(res.data.likeCount);
      } else {
        // Rollback
        setHasLiked(!nextLiked);
        setLikeCount((prev) => (nextLiked ? Math.max(0, prev - 1) : prev + 1));
      }
    } catch {
      // Rollback
      setHasLiked(!nextLiked);
      setLikeCount((prev) => (nextLiked ? Math.max(0, prev - 1) : prev + 1));
    } finally {
      setIsLiking(false);
    }
  };

  return (
    <Card className="border-border bg-surface hover:border-border/80 transition-colors">
      <div className="space-y-3.5 p-4 sm:p-5">
        {/* Post Header: Author + Timestamp */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href={`/u/${post.author.username}`}
            className="group flex min-w-0 items-center gap-2.5 focus:outline-none"
          >
            <UserAvatar
              username={post.author.username}
              avatarColor={post.author.avatarColor}
              size="sm"
            />
            <div className="min-w-0">
              <span className="text-text group-hover:text-primary block truncate text-xs font-semibold">
                {post.author.displayName || post.author.username}
              </span>
              <span className="text-muted block truncate font-mono text-[11px]">
                @{post.author.username}
              </span>
            </div>
          </Link>

          <span className="text-muted shrink-0 font-mono text-[11px]">
            {formatRelativeTime(post.createdAt)}
          </span>
        </div>

        {/* Title Lockup Strip with GeneratedCover */}
        <Link
          href={`/title/${review.titleSlug}`}
          className="bg-surface-2/60 hover:bg-surface-2 border-border/70 group flex items-center justify-between gap-3 rounded-[var(--radius-button)] border p-2 transition-colors focus:outline-none"
        >
          <div className="flex min-w-0 items-center gap-3">
            <GeneratedCover
              id={review.titleId}
              title={review.titleName}
              type={review.titleType}
              year={review.titleYear}
              coverUrl={review.titleCoverUrl}
              size="xs"
              aspectRatio="poster"
              showTypeBadge={false}
              showDetails={false}
              className="h-11 w-8 shrink-0 shadow-xs"
            />
            <div className="min-w-0">
              <div className="text-text group-hover:text-primary truncate text-xs font-semibold">
                {review.titleName}
              </div>
              <div className="text-muted flex items-center gap-2 text-[11px]">
                <span className="font-mono">{review.titleYear || "—"}</span>
                <span>•</span>
                <span className="text-muted/80 capitalize">
                  {review.titleType} Review
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <TypeBadge type={review.titleType} size="sm" />
            {/* Decoupled, Fixed Verdict Badge */}
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-[var(--radius-button)] px-2 py-0.5 text-xs font-semibold",
                verdictOption.textClass
              )}
              style={{
                backgroundColor: `color-mix(in srgb, ${verdictOption.colorVar} 15%, transparent)`,
                borderColor: `color-mix(in srgb, ${verdictOption.colorVar} 40%, transparent)`,
                borderWidth: "1px",
              }}
            >
              <span>{verdictOption.shortLabel}</span>
            </span>
          </div>
        </Link>

        {/* Review Body */}
        <div className="space-y-2">
          {review.containsSpoilers && (
            <div className="flex items-center justify-between">
              <span className="border-danger/30 bg-danger/10 text-danger inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold">
                Contains Spoilers
              </span>
              <button
                type="button"
                onClick={() => setRevealSpoiler(!revealSpoiler)}
                className="text-muted hover:text-text cursor-pointer text-[11px] font-medium"
              >
                {revealSpoiler ? (
                  <span className="flex items-center gap-1">
                    <EyeOff className="h-3 w-3" /> Hide Spoilers
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <Eye className="h-3 w-3" /> Reveal Spoilers
                  </span>
                )}
              </button>
            </div>
          )}

          <div
            className={cn(
              "text-text/90 text-xs leading-relaxed transition-all duration-200",
              review.containsSpoilers &&
                !revealSpoiler &&
                "cursor-pointer blur-sm select-none"
            )}
            onClick={() => {
              if (review.containsSpoilers && !revealSpoiler) {
                setRevealSpoiler(true);
              }
            }}
          >
            {review.body}
          </div>
        </div>

        {/* Footer Actions: Like Counter & Title Link */}
        <div className="border-border/50 flex items-center justify-between border-t pt-3">
          <button
            type="button"
            onClick={handleLikeToggle}
            disabled={!currentUserId || isLiking}
            className={cn(
              "flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors",
              hasLiked
                ? "text-rose bg-rose/10"
                : "text-muted hover:text-text hover:bg-surface-2",
              !currentUserId && "cursor-default opacity-70"
            )}
            aria-label={hasLiked ? "Unlike review" : "Like review"}
          >
            <Heart
              className={cn(
                "h-3.5 w-3.5",
                hasLiked && "text-rose fill-current"
              )}
            />
            <span className="font-mono text-[11px]">{likeCount}</span>
          </button>

          <Link
            href={`/title/${review.titleSlug}`}
            className="text-muted hover:text-primary flex items-center gap-1 text-[11px] font-medium transition-colors"
          >
            <MessageSquare className="h-3 w-3" />
            <span>Discussion & Title Page</span>
          </Link>
        </div>
      </div>
    </Card>
  );
}
