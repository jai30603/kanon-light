"use client";

import * as React from "react";
import Link from "next/link";
import { TypeBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { FeedPost } from "@/features/feed/queries";
import { togglePostLikeAction } from "@/features/feed/actions";
import { listVerdictsInOrder } from "@/lib/verdict-config";
import { PostCardShell } from "./post-card-shell";
import { LikeButton } from "./like-button";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";

export interface VerdictSharePostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
  variant?: "default" | "compact";
}

export function VerdictSharePostCard({
  post,
  currentUserId,
  variant = "default",
}: VerdictSharePostCardProps) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const verdictShare = post.verdictShare;

  const [hasLiked, setHasLiked] = React.useState(
    verdictShare?.viewerHasLiked ?? false
  );
  const [likeCount, setLikeCount] = React.useState(
    verdictShare?.likeCount ?? 0
  );
  const [isLiking, setIsLiking] = React.useState(false);

  if (!verdictShare) return null;

  const total = verdictShare.totalVotes;
  const safeTotal = total > 0 ? total : 1;
  const isOwner = currentUserId && post.author.id === currentUserId;

  if (variant === "compact") {
    return (
      <Link
        href={`/title/${verdictShare.titleSlug}`}
        className="border-border/60 bg-surface-2/60 hover:border-primary/50 hover:bg-surface-2 group flex w-full items-start gap-3 rounded-xl border p-2.5 text-left transition-all"
      >
        <div className="border-border/40 aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-lg border shadow-2xs">
          <GeneratedCover
            id={verdictShare.titleId}
            title={verdictShare.titleName}
            type={verdictShare.titleType}
            year={verdictShare.titleYear}
            coverUrl={verdictShare.titleCoverUrl}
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
              {verdictShare.titleName}
            </span>
            <TypeBadge type={verdictShare.titleType} size="sm" />
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-muted font-mono text-[10px] uppercase">
              Score:
            </span>
            <span className="text-text font-heading font-mono text-sm font-black tabular-nums">
              {verdictShare.score.toFixed(1)}
            </span>
            <span className="text-muted font-mono text-[10px]">/10</span>
          </div>
          <span className="text-muted block font-mono text-[10px]">
            {verdictShare.totalVotes.toLocaleString()} votes
          </span>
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
      setLikeCount((prev: number) =>
        nextLiked ? prev + 1 : Math.max(0, prev - 1)
      );

      try {
        const res = await togglePostLikeAction({ postId: post.id });
        if (res.success && res.data) {
          setHasLiked(res.data.liked);
          setLikeCount(res.data.likeCount);
        } else {
          setHasLiked(!nextLiked);
          setLikeCount((prev: number) =>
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
        setLikeCount((prev: number) =>
          nextLiked ? Math.max(0, prev - 1) : prev + 1
        );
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

  const percentages: Record<number, number> = {
    1: Math.round((verdictShare.v1Count / safeTotal) * 100),
    2: Math.round((verdictShare.v2Count / safeTotal) * 100),
    3: Math.round((verdictShare.v3Count / safeTotal) * 100),
    4: Math.round((verdictShare.v4Count / safeTotal) * 100),
    5: Math.round((verdictShare.v5Count / safeTotal) * 100),
    6: Math.round((verdictShare.v6Count / safeTotal) * 100),
  };

  const scoreFormatted = verdictShare.score.toFixed(1);

  const footerExtra = (
    <div className="flex items-center gap-3">
      <LikeButton
        hasLiked={hasLiked}
        likeCount={likeCount}
        onToggle={handleLikeToggle}
        disabled={isLiking || Boolean(isOwner)}
        ariaLabel={hasLiked ? "Unlike verdict share" : "Like verdict share"}
      />

      <div className="text-muted flex items-center gap-1.5 font-mono text-[11px]">
        <span>Community Verdict</span>
      </div>
    </div>
  );

  return (
    <PostCardShell
      postId={post.id}
      shareUrl={`/title/${verdictShare.titleSlug}`}
      author={post.author}
      createdAt={post.createdAt}
      postType="verdict_share"
      footerExtra={footerExtra}
      socialProof={post.socialProof}
      footerCta={{
        label: "Explore Title & Rate",
        href: `/title/${verdictShare.titleSlug}`,
      }}
    >
      <div className="space-y-3.5">
        {/* Left-Aligned Thumbnail + Title & Score Lockup */}
        <div className="flex items-start gap-3.5">
          <Link
            href={`/title/${verdictShare.titleSlug}`}
            className="group border-border/80 relative block aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-lg border shadow-xs transition-transform duration-200 hover:scale-[1.03] sm:w-16"
          >
            {/* Feed card, not an export card: real covers follow the
                realCovers switch like every other feed card. */}
            <GeneratedCover
              id={verdictShare.titleId}
              title={verdictShare.titleName}
              type={verdictShare.titleType}
              year={verdictShare.titleYear}
              coverUrl={verdictShare.titleCoverUrl}
              size="sm"
              aspectRatio="poster"
              showTypeBadge={false}
              showDetails={false}
              className="h-full w-full object-cover"
            />
          </Link>

          <div className="min-w-0 flex-1 space-y-1.5">
            <Link
              href={`/title/${verdictShare.titleSlug}`}
              className="text-text hover:text-accent-fg font-heading block truncate text-sm font-bold tracking-tight transition-colors sm:text-base"
            >
              {verdictShare.titleName}
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <TypeBadge type={verdictShare.titleType} size="sm" />
              {verdictShare.titleYear && (
                <span className="text-muted font-mono text-xs">
                  {verdictShare.titleYear}
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-1.5 pt-0.5">
              <span className="text-muted font-mono text-[10px] tracking-wider uppercase">
                Community:
              </span>
              <span className="font-heading text-text font-mono text-sm font-black tabular-nums sm:text-base">
                {scoreFormatted}
              </span>
              <span className="text-muted font-mono text-xs font-semibold">
                /10
              </span>
              <span className="text-muted font-mono text-[11px]">
                • {total.toLocaleString()} {total === 1 ? "vote" : "votes"}
              </span>
            </div>
          </div>
        </div>

        {/* Breakdown Mini-Bars directly in content area — NO double-nested border */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-3 gap-1.5 text-xs sm:grid-cols-6 sm:gap-2">
            {listVerdictsInOrder("best").map((opt) => {
              const Icon = opt.icon;
              return (
                <div
                  key={opt.level}
                  className="border-border/50 bg-surface-2/40 flex flex-col items-center rounded-xl border p-1.5 text-center"
                >
                  <div className="flex items-center gap-1">
                    <Icon
                      aria-hidden="true"
                      className={`h-3 w-3 shrink-0 ${opt.textClass}`}
                    />
                    <span className="text-muted max-w-[56px] truncate text-[10px]">
                      {opt.shortLabel}
                    </span>
                  </div>
                  <span className="text-text font-mono text-xs font-bold tabular-nums">
                    {percentages[opt.level] ?? 0}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PostCardShell>
  );
}
