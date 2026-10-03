"use client";

import * as React from "react";
import Link from "next/link";
import { TypeBadge, VerdictBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { FeedPost } from "@/features/feed/queries";
import { toggleReviewLikeAction } from "@/features/reviews/actions";
import { Heart, Eye, EyeOff } from "lucide-react";
import { PostCardShell } from "./post-card-shell";
import { cn } from "@/lib/utils";

export interface ReviewPostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
  variant?: "default" | "compact";
}

export function ReviewPostCard({
  post,
  currentUserId,
  variant = "default",
}: ReviewPostCardProps) {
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

  if (variant === "compact") {
    return (
      <Link
        href={`/title/${review.titleSlug}`}
        className="border-border/80 bg-surface/90 hover:border-primary/50 hover:bg-surface group flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-button)] border p-2.5 text-left shadow-xs transition-all"
      >
        <div className="aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-[var(--radius-button)] shadow-xs">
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
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-text group-hover:text-primary font-heading truncate text-xs font-bold transition-colors">
              {review.titleName}
            </span>
            <TypeBadge type={review.titleType} size="sm" />
          </div>
          <div>
            <VerdictBadge verdict={review.verdict} />
          </div>
          {review.body && (
            <p
              className={cn(
                "text-text-secondary line-clamp-2 text-[11px] leading-relaxed",
                review.containsSpoilers && "blur-[2px] select-none"
              )}
            >
              {review.containsSpoilers ? "Contains spoilers" : review.body}
            </p>
          )}
        </div>
      </Link>
    );
  }

  const handleLikeToggle = async () => {
    if (!currentUserId || isLiking) return;

    setIsLiking(true);
    const nextLiked = !hasLiked;
    setHasLiked(nextLiked);
    setLikeCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));

    try {
      const res = await toggleReviewLikeAction({ reviewId: review.id });
      if (res.success && res.data) {
        setHasLiked(res.data.liked);
        setLikeCount(res.data.likeCount);
      } else {
        setHasLiked(!nextLiked);
        setLikeCount((prev) => (nextLiked ? Math.max(0, prev - 1) : prev + 1));
      }
    } catch {
      setHasLiked(!nextLiked);
      setLikeCount((prev) => (nextLiked ? Math.max(0, prev - 1) : prev + 1));
    } finally {
      setIsLiking(false);
    }
  };

  const likeButton = (
    <button
      type="button"
      onClick={handleLikeToggle}
      disabled={!currentUserId || isLiking}
      className={cn(
        "flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-button)] px-2.5 py-1 text-xs font-semibold transition-colors",
        hasLiked
          ? "border-rose/30 bg-rose/15 text-rose border"
          : "hover:bg-surface-2 text-muted hover:text-text border border-transparent",
        !currentUserId && "cursor-default opacity-70"
      )}
      aria-label={hasLiked ? "Unlike review" : "Like review"}
    >
      <Heart
        className={cn("h-3.5 w-3.5", hasLiked && "text-rose fill-current")}
      />
      <span className="font-mono text-xs">{likeCount}</span>
    </button>
  );

  return (
    <PostCardShell
      postId={post.id}
      shareUrl={`/title/${review.titleSlug}`}
      author={post.author}
      createdAt={post.createdAt}
      postType="review"
      footerExtra={likeButton}
      footerCta={{
        label: "Explore Title & Rate",
        href: `/title/${review.titleSlug}`,
      }}
    >
      <div className="space-y-4">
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
      </div>
    </PostCardShell>
  );
}
