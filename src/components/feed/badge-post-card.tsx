"use client";

import Link from "next/link";
import { FeedPost } from "@/features/feed/queries";
import { Award, Sparkles } from "lucide-react";
import { PostCardShell } from "./post-card-shell";

export interface BadgePostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
  variant?: "default" | "compact";
}

export function BadgePostCard({
  post,
  variant = "default",
}: BadgePostCardProps) {
  if (variant === "compact") {
    return (
      <Link
        href={`/u/${post.author.username}`}
        className="border-border/80 bg-surface/90 hover:border-primary/50 hover:bg-surface group flex w-full max-w-sm items-center gap-2.5 rounded-[var(--radius-button)] border p-2.5 text-left shadow-xs transition-all"
      >
        <div className="bg-primary/15 border-primary/30 text-primary flex h-8 w-8 shrink-0 items-center justify-center rounded-full border">
          <Award className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-text group-hover:text-primary font-heading block truncate text-xs font-bold transition-colors">
            Badge Unlocked
          </span>
          <span className="text-muted block truncate font-mono text-[11px]">
            {post.badge?.badgeKey || "Special Achievement Badge"}
          </span>
        </div>
      </Link>
    );
  }

  return (
    <PostCardShell
      postId={post.id}
      shareUrl={`/u/${post.author.username}`}
      author={post.author}
      createdAt={post.createdAt}
      postType="badge"
      footerCta={{
        label: "View Profile Badges",
        href: `/u/${post.author.username}`,
      }}
    >
      <div className="bg-surface-2/60 border-border/70 flex items-center gap-3.5 rounded-[var(--radius-button)] border p-3">
        <div className="bg-primary/15 border-primary/30 text-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-full border">
          <Award className="h-5 w-5" />
        </div>
        <div>
          <div className="text-text font-heading flex items-center gap-1.5 text-xs font-bold">
            <span>Badge Unlocked</span>
            <Sparkles className="text-brand-orange h-3 w-3" />
          </div>
          <p className="text-text-secondary text-[11px]">
            {post.badge?.badgeKey || "Special Achievement Badge"}
          </p>
        </div>
      </div>
    </PostCardShell>
  );
}
