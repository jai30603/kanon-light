"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Review } from "@/lib/types";
import { UserAvatar } from "@/components/ui/avatar";
import { VerdictBadge } from "@/components/ui/badge";
import {
  Heart,
  AlertTriangle,
  Eye,
  EyeOff,
  Trash2,
  Flag,
  Share2,
} from "lucide-react";
import { cn, formatCompactCount } from "@/lib/utils";
import { ReportDialog } from "@/components/reports/report-dialog";
import { useToast } from "@/components/ui/toast";
import { TrustedCriticBadge } from "@/components/platform/trusted-critic-badge";
import { CommentsSection } from "@/components/comments/comments-section";
import type { CommentItem } from "@/features/comments/queries";
import { validateDeepLinkParam } from "@/lib/validation/deep-links";
import { SocialProofBadge } from "@/components/social/social-proof-badge";
import type { SocialProofDisplay } from "@/features/social-proof/rules";

export interface ReviewCardProps {
  review: Review & { isLikedByViewer?: boolean };
  showTitleLink?: boolean;
  autoOpenComments?: boolean;
  initialComments?: CommentItem[];
  initialNextCursor?: string | null;
  initialHasMore?: boolean;
  className?: string;
  isOwner?: boolean;
  currentUser?: {
    id: string;
    username: string;
    displayName?: string | null;
    avatarColor?: string | null;
    role?: string;
    isSuspended?: boolean;
  } | null;
  onToggleLike?: (reviewId: string) => Promise<void> | void;
  onLike?: () => Promise<void> | void;
  onDelete?: () => Promise<void> | void;
  socialProof?: SocialProofDisplay | null;
  /** Shows the admin-granted Trusted critic label next to the author. */
  isTrustedCritic?: boolean;
}

export function ReviewCard({
  review,
  showTitleLink = false,
  autoOpenComments = false,
  initialComments,
  initialNextCursor,
  initialHasMore,
  className,
  isOwner = false,
  currentUser,
  onToggleLike,
  onLike,
  onDelete,
  socialProof,
  isTrustedCritic = false,
}: ReviewCardProps) {
  const { toast } = useToast();
  const [isSpoilerHidden, setIsSpoilerHidden] = React.useState(
    review.isSpoiler
  );
  const [liked, setLiked] = React.useState(Boolean(review.isLikedByViewer));
  const [likesCount, setLikesCount] = React.useState(review.likes);
  const [isReportOpen, setIsReportOpen] = React.useState(false);

  const handleCopyLink = async () => {
    try {
      const url = `${window.location.origin}/review/${review.id}`;
      await navigator.clipboard.writeText(url);
      toast({
        title: "Link Copied",
        description: "Review link copied to clipboard.",
        type: "success",
      });
    } catch {
      toast({
        title: "Could not copy",
        description: "Please copy the URL directly from your browser.",
        type: "danger",
      });
    }
  };

  const searchParams = useSearchParams();
  const targetedReviewId = validateDeepLinkParam(searchParams?.get("review"));
  const isTargeted = targetedReviewId === review.id;

  React.useEffect(() => {
    if (isTargeted) {
      const el = document.getElementById(`review-${review.id}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [isTargeted, review.id]);

  const handleLike = async () => {
    if (isOwner) {
      toast({
        title: "Action Not Allowed",
        description: "You cannot like your own post.",
        type: "danger",
      });
      return;
    }

    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikesCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));
    if (onToggleLike) {
      try {
        await onToggleLike(review.id);
      } catch {
        setLiked(!nextLiked);
        setLikesCount((prev) => (nextLiked ? Math.max(0, prev - 1) : prev + 1));
      }
    } else if (onLike) {
      try {
        await onLike();
      } catch {
        setLiked(!nextLiked);
        setLikesCount((prev) => (nextLiked ? Math.max(0, prev - 1) : prev + 1));
      }
    }
  };

  return (
    <div
      id={`review-${review.id}`}
      className={cn(
        "glass space-y-3.5 rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)] transition-colors sm:p-5",
        className
      )}
    >
      {/* Header: User Profile + Distinct Verdict Badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href={`/u/${review.username}`}
            className="group focus-visible:ring-ring flex shrink-0 items-center rounded-md focus:outline-none focus-visible:ring-1"
          >
            <UserAvatar
              name={review.displayName}
              initials={review.userInitials}
              size="sm"
            />
          </Link>
          <div className="flex min-w-0 flex-col">
            <Link
              href={`/u/${review.username}`}
              className="text-text hover:text-accent-fg focus-visible:ring-ring truncate text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-1"
            >
              {review.displayName}
            </Link>
            {isTrustedCritic && <TrustedCriticBadge className="w-fit" />}
            <span className="text-muted truncate font-mono text-[11px]">
              <Link
                href={`/u/${review.username}`}
                className="hover:text-text hover:underline focus-visible:outline-none"
              >
                @{review.username}
              </Link>
              {" • "}
              <Link
                href={`/review/${review.id}`}
                className="hover:text-text hover:underline focus-visible:outline-none"
              >
                {review.createdAt}
              </Link>
            </span>
          </div>
        </div>

        {/* Distinct Pill Verdict Badge */}
        <VerdictBadge verdict={review.verdict} />
      </div>

      {/* Optional Title Context */}
      {showTitleLink && (
        <div className="text-text-secondary border-border border-l-2 py-0.5 pl-2 text-xs">
          Review for{" "}
          <Link
            href={`/title/${review.titleSlug}`}
            className="text-text hover:text-accent-fg focus-visible:ring-ring rounded-md font-medium transition-colors focus-visible:ring-1 focus-visible:outline-none"
          >
            {review.titleName}
          </Link>
        </div>
      )}

      {/* Review Content & Accessible Spoiler Handling */}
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
              aria-label={
                isSpoilerHidden
                  ? "Reveal spoiler content"
                  : "Hide spoiler content"
              }
              className="text-text-secondary hover:text-text focus-visible:ring-ring inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] focus-visible:ring-1 focus-visible:outline-none"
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

        {/* Screen reader notice when spoiler is blurred */}
        {review.isSpoiler && isSpoilerHidden && (
          <p className="sr-only" aria-live="polite">
            Review text is hidden because it contains spoilers. Activate the
            reveal button to read.
          </p>
        )}

        <div
          aria-hidden={review.isSpoiler && isSpoilerHidden}
          className={cn(
            "text-text-secondary text-xs leading-relaxed transition-all sm:text-sm",
            review.isSpoiler &&
              isSpoilerHidden &&
              "pointer-events-none opacity-40 blur-sm select-none"
          )}
        >
          <p>{review.content}</p>
        </div>
      </div>

      {/* Actions: Likes, Report, Delete */}
      <div className="text-muted border-border/40 flex items-center justify-between border-t pt-2 text-xs">
        <div className="flex items-center gap-4">
          {(() => {
            const formattedLikes = formatCompactCount(likesCount);
            const showLikes = likesCount > 0;
            const fullLikesText = `${likesCount.toLocaleString()} ${likesCount === 1 ? "like" : "likes"}`;
            return (
              <button
                type="button"
                onClick={handleLike}
                disabled={isOwner}
                title={fullLikesText}
                aria-label={`${liked ? "Unlike review" : "Like review"}${showLikes ? ` (${fullLikesText})` : ""}`}
                className={cn(
                  "focus-visible:ring-ring inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md px-1 transition-colors focus-visible:ring-1 focus-visible:outline-none",
                  isOwner && "cursor-not-allowed opacity-60",
                  liked ? "text-danger font-medium" : "hover:text-text"
                )}
              >
                <Heart
                  className={cn(
                    "h-3.5 w-3.5",
                    liked && "fill-danger text-danger"
                  )}
                />
                {showLikes && (
                  <span className="font-mono">{formattedLikes}</span>
                )}
              </button>
            );
          })()}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyLink}
            title="Copy link to review"
            aria-label="Copy link to review"
            className="hover:text-text flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-1 transition-colors"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsReportOpen(true)}
            title="Report Review"
            aria-label="Report review"
            className="hover:text-danger flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-1 transition-colors"
          >
            <Flag className="h-3.5 w-3.5" />
          </button>
          <ReportDialog
            isOpen={isReportOpen}
            onOpenChange={setIsReportOpen}
            targetType="review"
            targetId={review.id}
            targetLabel={
              review.username ? `Review by @${review.username}` : "Review"
            }
          />
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              title="Delete Review"
              aria-label="Delete review"
              className="hover:text-danger flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-1 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Social Proof Badge */}
      {socialProof && (
        <div className="border-border/40 border-t pt-2">
          <SocialProofBadge proof={socialProof} />
        </div>
      )}

      {/* Expandable Comments Section */}
      <CommentsSection
        targetType="review"
        targetId={review.id}
        targetOwnerId={review.userId}
        initialCommentCount={review.commentCount ?? review.replies ?? 0}
        initialComments={initialComments}
        initialNextCursor={initialNextCursor}
        initialHasMore={initialHasMore}
        commentsDisabled={review.commentsDisabled}
        commentsAdminLocked={review.commentsAdminLocked}
        currentUser={currentUser}
        autoOpen={
          autoOpenComments ||
          (isTargeted && searchParams?.get("comments") === "open")
        }
      />
    </div>
  );
}
