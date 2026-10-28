"use client";

import * as React from "react";
import Link from "next/link";
import { FeedPost } from "@/features/feed/queries";
import { Award, Sparkles } from "lucide-react";
import { PostCardShell } from "./post-card-shell";
import { LikeButton } from "./like-button";

export interface BadgePostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
  variant?: "default" | "compact";
}

export function BadgePostCard({
  post,
  variant = "default",
}: BadgePostCardProps) {
  const [hasLiked, setHasLiked] = React.useState(false);
  const [likeCount, setLikeCount] = React.useState(0);

  if (variant === "compact") {
    return (
      <Link
        href={`/u/${post.author.username}`}
        className="border-border/60 bg-surface-2/60 hover:border-post-badge/50 hover:bg-surface-2 group flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all"
      >
        <div className="bg-post-badge/15 border-post-badge/30 text-post-badge flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border">
          <Award className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-text group-hover:text-post-badge font-heading block truncate text-xs font-bold transition-colors">
            Badge Unlocked
          </span>
          <span className="text-muted block truncate font-mono text-[11px]">
            {post.badge?.badgeKey || "Special Achievement Badge"}
          </span>
        </div>
      </Link>
    );
  }

  const handleLikeToggle = () => {
    setHasLiked(!hasLiked);
    setLikeCount((prev) => (hasLiked ? Math.max(0, prev - 1) : prev + 1));
  };

  return (
    <PostCardShell
      postId={post.id}
      shareUrl={`/u/${post.author.username}`}
      author={post.author}
      createdAt={post.createdAt}
      postType="badge"
      socialProof={post.socialProof}
      footerExtra={
        <LikeButton
          hasLiked={hasLiked}
          likeCount={likeCount}
          onToggle={handleLikeToggle}
          ariaLabel={hasLiked ? "Unlike badge post" : "Like badge post"}
        />
      }
      footerCta={{
        label: "View Profile Badges",
        href: `/u/${post.author.username}`,
      }}
    >
      <div className="flex items-center gap-3.5">
        <div className="bg-post-badge/15 border-post-badge/30 text-post-badge flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border shadow-2xs">
          <Award className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="text-text font-heading flex items-center gap-1.5 text-sm font-bold">
            <span>Badge Unlocked</span>
            <Sparkles className="text-post-badge h-3.5 w-3.5" />
          </div>
          <p className="text-text-secondary font-mono text-xs">
            {post.badge?.badgeKey || "Special Achievement Badge"}
          </p>
        </div>
      </div>
    </PostCardShell>
  );
}
