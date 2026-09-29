"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { TypeBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { FeedPost } from "@/features/feed/queries";
import { FolderHeart, ArrowRight } from "lucide-react";

export interface CollectionPostCardProps {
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

export function CollectionPostCard({ post }: CollectionPostCardProps) {
  const collection = post.collection;
  if (!collection) return null;

  return (
    <Card className="border-border bg-surface hover:border-border/80 transition-colors">
      <div className="space-y-3.5 p-4 sm:p-5">
        {/* Header: Author + Timestamp */}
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
            {formatRelativeTime(post.createdAt)}
          </span>
        </div>

        {/* Collection Header & Description */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FolderHeart className="text-primary h-4 w-4 shrink-0" />
            <Link
              href={`/collections/${collection.id}`}
              className="text-text hover:text-primary font-heading text-sm font-bold tracking-tight transition-colors"
            >
              {collection.name}
            </Link>
            <span className="text-muted font-mono text-xs">
              ({collection.itemCount}{" "}
              {collection.itemCount === 1 ? "title" : "titles"})
            </span>
          </div>

          {collection.description && (
            <p className="text-text-secondary text-xs leading-relaxed">
              {collection.description}
            </p>
          )}
        </div>

        {/* Horizontal Preview Strip of up to 5 Titles with GeneratedCover */}
        {collection.itemsPreview.length > 0 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {collection.itemsPreview.map((item) => (
              <Link
                key={item.titleId}
                href={`/title/${item.slug}`}
                className="bg-surface-2/60 hover:bg-surface-2 border-border/70 group flex flex-col justify-between rounded-[var(--radius-button)] border p-2 transition-colors focus:outline-none"
              >
                <GeneratedCover
                  id={item.titleId}
                  title={item.title}
                  type={item.type}
                  year={item.year}
                  coverUrl={item.coverUrl}
                  size="xs"
                  aspectRatio="poster"
                  showTypeBadge={false}
                  showDetails={false}
                  className="h-16 w-full shadow-xs transition-transform duration-200 group-hover:scale-[1.02]"
                />
                <div className="mt-2 space-y-1">
                  <span className="text-text group-hover:text-primary block truncate text-xs font-semibold">
                    {item.title}
                  </span>
                  <div className="flex items-center justify-between">
                    <TypeBadge type={item.type} size="sm" />
                    {item.year && (
                      <span className="text-muted font-mono text-[10px]">
                        {item.year}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Footer: Link to full collection */}
        <div className="border-border/50 flex items-center justify-between border-t pt-3">
          <span className="text-muted font-mono text-[11px]">
            Collection Share
          </span>
          <Link
            href={`/collections/${collection.id}`}
            className="text-primary hover:text-primary-hover flex items-center gap-1 text-xs font-semibold transition-colors"
          >
            <span>View full collection</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
