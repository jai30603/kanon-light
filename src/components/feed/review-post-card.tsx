"use client";

import * as React from "react";
import Link from "next/link";
import { TypeBadge, VerdictBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { FeedPost } from "@/features/feed/queries";
import { toggleReviewLikeAction } from "@/features/reviews/actions";
import { Eye, EyeOff } from "lucide-react";
import { PostCardShell } from "./post-card-shell";
import { cn } from "@/lib/utils";

import { LikeButton } from "./like-button";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { CommentsSection } from "@/components/comments/comments-section";

export interface ReviewPostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
  currentUser?: {
    id: string;
    username: string;
    displayName?: string | null;
    avatarColor?: string | null;
    role?: string;
    isSuspended?: boolean;
  } | null;
  variant?: "default" | "compact";
}

export function ReviewPostCard({
  post,
  currentUserId,
  currentUser,
  variant = "default",
}: ReviewPostCardProps) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const review = post.review;
  const isOwner = Boolean(currentUserId && currentUserId === post.author.id);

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
        className="border-border/60 bg-surface-2/60 hover:border-primary/50 hover:bg-surface-2 group flex w-full items-start gap-3 rounded-xl border p-2.5 text-left transition-all"
      >
        <div className="border-border/40 aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-lg border shadow-2xs">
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
            <span className="text-text group-hover:text-accent-fg font-heading truncate text-xs font-bold transition-colors">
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

  const handleLikeToggle = () => {
    if (isLiking) return;

    requireAuth(async () => {
      if (isOwner) {
        toast({
          title: "Action Not Allowed",
          description: "You cannot like your own post.",
          type: "danger",
        });
        return;
      }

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
          setLikeCount((prev) =>
            nextLiked ? Math.max(0, prev - 1) : prev + 1
          );
          toast({
            title: "Could not update like",
            description: res.error || "Please try again.",
            type: "danger",
          });
        }
      } catch {
        setHasLiked(!nextLiked);
        setLikeCount((prev) => (nextLiked ? Math.max(0, prev - 1) : prev + 1));
        toast({
          title: "Error",
          description: "Failed to update like. Please try again.",
          type: "danger",
        });
      } finally {
        setIsLiking(false);
      }
    });
  };

  const likeButton = (
    <LikeButton
      hasLiked={hasLiked}
      likeCount={likeCount}
      onToggle={handleLikeToggle}
      disabled={isLiking || isOwner}
      ariaLabel={hasLiked ? "Unlike review" : "Like review"}
    />
  );

  return (
    <PostCardShell
      postId={post.id}
      shareUrl={`/title/${review.titleSlug}`}
      author={post.author}
      createdAt={post.createdAt}
      postType="review"
      footerExtra={likeButton}
      socialProof={post.socialProof}
      footerCta={{
        label: "Explore Title & Rate",
        href: `/title/${review.titleSlug}`,
      }}
    >
      <div className="space-y-3.5">
        {/* Left-Aligned Thumbnail + Title & Verdict Lockup */}
        <div className="flex items-start gap-3.5">
          <Link
            href={`/title/${review.titleSlug}`}
            className="group border-border/80 relative block aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-lg border shadow-xs transition-transform duration-200 hover:scale-[1.03] sm:w-16"
          >
            <GeneratedCover
              id={review.titleId}
              title={review.titleName}
              type={review.titleType}
              year={review.titleYear}
              coverUrl={review.titleCoverUrl}
              size="sm"
              aspectRatio="poster"
              showTypeBadge={false}
              showDetails={false}
              className="h-full w-full object-cover"
            />
          </Link>

          <div className="min-w-0 flex-1 space-y-1.5">
            <Link
              href={`/title/${review.titleSlug}`}
              className="text-text hover:text-accent-fg font-heading block truncate text-sm font-bold tracking-tight transition-colors sm:text-base"
            >
              {review.titleName}
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <TypeBadge type={review.titleType} size="sm" />
              {review.titleYear && (
                <span className="text-muted font-mono text-xs">
                  {review.titleYear}
                </span>
              )}
            </div>

            <div className="pt-0.5">
              <VerdictBadge verdict={review.verdict} />
            </div>
          </div>
        </div>

        {/* Review Text Body directly in content area — NO double-nested border */}
        <div className="space-y-2">
          {review.containsSpoilers && (
            <div className="flex items-center justify-between pb-1">
              <span className="border-danger/40 bg-danger/15 text-danger inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase">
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
              "text-text/90 text-xs leading-relaxed whitespace-pre-line transition-[filter,opacity] duration-300 ease-out sm:text-sm",
              review.containsSpoilers && !revealSpoiler
                ? "cursor-pointer opacity-30 blur-sm select-none"
                : "opacity-100 blur-none"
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

        {/* Expandable Comments Section */}
        <CommentsSection
          targetType="review"
          targetId={review.id}
          targetOwnerId={post.author.id}
          initialCommentCount={review.commentCount ?? 0}
          commentsDisabled={review.commentsDisabled}
          commentsAdminLocked={review.commentsAdminLocked}
          currentUser={currentUser}
        />
      </div>
    </PostCardShell>
  );
}
