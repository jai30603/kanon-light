"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { TypeBadge, VerdictBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { GeneratedCover } from "@/components/ui/generated-cover";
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
    <Card className="border-border bg-surface hover:border-border/80 shadow-sm transition-all">
      <div className="space-y-4 p-4 sm:p-5">
        {/* Trading Card Visual Anchor: Large Centered Cover Art */}
        <div className="flex flex-col items-center">
          <Link
            href={`/title/${review.titleSlug}`}
            className="group relative block aspect-[2/3] w-40 overflow-hidden rounded-[var(--radius-button)] shadow-xl transition-transform duration-200 hover:scale-[1.03] sm:w-48"
          >
            <GeneratedCover
              id={review.titleId}
              title={review.titleName}
              type={review.titleType}
              year={review.titleYear}
              coverUrl={review.titleCoverUrl}
              size="md"
              aspectRatio="poster"
              showTypeBadge={false}
              showDetails={false}
              className="h-full w-full object-cover"
            />
          </Link>

          {/* Title Header Lockup */}
          <div className="mt-3 max-w-md space-y-1.5 text-center">
            <Link
              href={`/title/${review.titleSlug}`}
              className="text-text hover:text-primary font-heading block truncate text-base font-bold transition-colors sm:text-lg"
            >
              {review.titleName}
            </Link>

            <div className="flex items-center justify-center gap-2">
              <TypeBadge type={review.titleType} size="sm" />
              <span className="text-muted font-mono text-xs">
                {review.titleYear || "—"}
              </span>
            </div>

            {/* Centered Distinct Verdict Pill */}
            <div className="flex justify-center pt-1">
              <VerdictBadge verdict={review.verdict} />
            </div>
          </div>
        </div>

        {/* Review Text Body with Accessible Spoiler Blur Toggle */}
        <div className="border-border/50 bg-surface-2/40 space-y-2 rounded-[var(--radius-button)] border p-3.5">
          {review.containsSpoilers && (
            <div className="border-border/40 flex items-center justify-between border-b pb-2">
              <span className="border-danger/40 bg-danger/15 text-danger inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase">
                Contains Spoilers
              </span>
              <button
                type="button"
                onClick={() => setRevealSpoiler(!revealSpoiler)}
                className="text-text-secondary hover:text-text cursor-pointer text-xs font-medium transition-colors"
              >
                {revealSpoiler ? (
                  <span className="flex items-center gap-1">
                    <EyeOff className="h-3.5 w-3.5" /> Hide
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" /> Reveal
                  </span>
                )}
              </button>
            </div>
          )}

          <div
            className={cn(
              "text-text/90 text-xs leading-relaxed whitespace-pre-line transition-all duration-200 sm:text-sm",
              review.containsSpoilers &&
                !revealSpoiler &&
                "cursor-pointer opacity-40 blur-sm select-none"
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

        {/* Footer: Like Controls + Author & Relative Time */}
        <div className="border-border/50 flex items-center justify-between border-t pt-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleLikeToggle}
              disabled={!currentUserId || isLiking}
              className={cn(
                "flex items-center gap-1.5 rounded-[var(--radius-button)] px-2.5 py-1 text-xs font-semibold transition-colors",
                hasLiked
                  ? "text-rose bg-rose/15 border-rose/30 border"
                  : "text-muted hover:text-text hover:bg-surface-2 border border-transparent",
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
              <span className="font-mono text-xs">{likeCount}</span>
            </button>

            <Link
              href={`/title/${review.titleSlug}`}
              className="text-muted hover:text-primary hidden items-center gap-1 text-xs font-medium transition-colors sm:flex"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Title Page</span>
            </Link>
          </div>

          {/* Author Lockup & Relative Time */}
          <Link
            href={`/u/${post.author.username}`}
            className="group flex items-center gap-2 focus:outline-none"
          >
            <UserAvatar
              username={post.author.username}
              avatarColor={post.author.avatarColor}
              size="sm"
            />
            <div className="text-right">
              <span className="text-text group-hover:text-primary block truncate text-xs font-semibold">
                {post.author.displayName || post.author.username}
              </span>
              <span className="text-muted block font-mono text-[10px]">
                {formatRelativeTime(post.createdAt)}
              </span>
            </div>
          </Link>
        </div>
      </div>
    </Card>
  );
}
