"use client";

import * as React from "react";
import { FeedPost } from "@/features/feed/queries";
import { Award, Sparkles } from "lucide-react";
import { PostCardShell } from "./post-card-shell";

export interface BadgePostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
}

export function BadgePostCard({ post }: BadgePostCardProps) {
  return (
    <PostCardShell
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
