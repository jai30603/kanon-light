"use client";

import * as React from "react";
import Link from "next/link";
import { TypeBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { FeedPost } from "@/features/feed/queries";
import { togglePostLikeAction } from "@/features/feed/actions";
import { VERDICT_CONFIG, type VerdictLevel } from "@/lib/verdict-config";
import { PostCardShell } from "./post-card-shell";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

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
        className="border-border/80 bg-surface/90 hover:border-primary/50 hover:bg-surface group flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-button)] border p-2.5 text-left shadow-xs transition-all"
      >
        <div className="aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-[var(--radius-button)] shadow-xs">
          <GeneratedCover
            id={verdictShare.titleId}
            title={verdictShare.titleName}
            type={verdictShare.titleType}
            year={verdictShare.titleYear}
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

  const handleLikeToggle = async () => {
    if (!currentUserId || isLiking) return;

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
  };

  const percentages = {
    1: Math.round((verdictShare.v1Count / safeTotal) * 100),
    2: Math.round((verdictShare.v2Count / safeTotal) * 100),
    3: Math.round((verdictShare.v3Count / safeTotal) * 100),
    4: Math.round((verdictShare.v4Count / safeTotal) * 100),
  };

  const scoreFormatted = verdictShare.score.toFixed(1);

  const footerExtra = (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={handleLikeToggle}
        disabled={!currentUserId || isLiking || Boolean(isOwner)}
        className={cn(
          "flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-button)] px-2.5 py-1 text-xs font-semibold transition-colors",
          hasLiked
            ? "border-rose/30 bg-rose/15 text-rose border"
            : "hover:bg-surface-2 text-muted hover:text-text border border-transparent",
          (!currentUserId || isOwner) && "cursor-default opacity-70"
        )}
        aria-label={hasLiked ? "Unlike verdict share" : "Like verdict share"}
      >
        <Heart
          className={cn("h-3.5 w-3.5", hasLiked && "text-rose fill-current")}
        />
        <span className="font-mono text-xs">{likeCount}</span>
      </button>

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
      footerCta={{
        label: "Explore Title & Rate",
        href: `/title/${verdictShare.titleSlug}`,
      }}
    >
      <div className="space-y-4">
        {/* Visual Content: Generated Cover + Title Lockup + Verdict Gauge */}
        <div className="flex flex-col items-center">
          <Link
            href={`/title/${verdictShare.titleSlug}`}
            className="group relative block aspect-[2/3] w-36 overflow-hidden rounded-[var(--radius-button)] shadow-xl transition-transform duration-200 hover:scale-[1.03] sm:w-44"
          >
            {/* STRICT RULE: Always render GeneratedCover without coverUrl */}
            <GeneratedCover
              id={verdictShare.titleId}
              title={verdictShare.titleName}
              type={verdictShare.titleType}
              year={verdictShare.titleYear}
              size="md"
              aspectRatio="poster"
              showTypeBadge={false}
              showDetails={false}
              className="h-full w-full object-cover"
            />
          </Link>

          {/* Title Lockup */}
          <div className="mt-3 max-w-md space-y-1 text-center">
            <Link
              href={`/title/${verdictShare.titleSlug}`}
              className="text-text hover:text-primary font-heading block truncate text-base font-bold transition-colors sm:text-lg"
            >
              {verdictShare.titleName}
            </Link>

            <div className="flex items-center justify-center gap-2">
              <TypeBadge type={verdictShare.titleType} size="sm" />
              <span className="text-muted font-mono text-xs">
                {verdictShare.titleYear || "—"}
              </span>
            </div>
          </div>
        </div>

        {/* Compact Verdict Score & Breakdown Card */}
        <div className="border-border/50 bg-surface-2/40 space-y-3 rounded-[var(--radius-button)] border p-3.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-muted block font-mono text-[10px] tracking-wider uppercase">
                Community Score
              </span>
              <div className="flex items-baseline gap-1">
                <span className="font-heading text-text font-mono text-2xl font-black tabular-nums">
                  {scoreFormatted}
                </span>
                <span className="text-muted font-mono text-xs font-semibold">
                  /10
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-text-secondary font-mono text-xs font-medium tabular-nums">
                {total.toLocaleString()}{" "}
                {total === 1 ? "total vote" : "total votes"}
              </span>
            </div>
          </div>

          {/* Breakdown Mini-Bars */}
          <div className="space-y-1.5 pt-1">
            <div className="grid grid-cols-4 gap-1.5 text-xs">
              {([1, 2, 3, 4] as VerdictLevel[]).map((lvl) => {
                const opt = VERDICT_CONFIG[lvl];
                return (
                  <div
                    key={lvl}
                    className="bg-surface border-border/40 flex flex-col items-center rounded-[var(--radius-button)] border p-1 text-center"
                  >
                    <div className="flex items-center gap-1">
                      <div
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: opt.colorVar }}
                      />
                      <span className="text-muted max-w-[50px] truncate text-[10px]">
                        {opt.label}
                      </span>
                    </div>
                    <span className="text-text font-mono text-[11px] font-bold tabular-nums">
                      {percentages[lvl]}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </PostCardShell>
  );
}
