"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { FeedPost } from "@/features/feed/queries";
import { Award, Sparkles } from "lucide-react";

export interface BadgePostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
}

export function BadgePostCard({ post }: BadgePostCardProps) {
  return (
    <Card className="border-border bg-surface border">
      <div className="space-y-3.5 p-4 sm:p-5">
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
            Achievement
          </span>
        </div>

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
      </div>
    </Card>
  );
}
