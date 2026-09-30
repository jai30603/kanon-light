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

  const [featuredItem, ...restItems] = collection.itemsPreview;

  return (
    <Card className="border-border bg-surface hover:border-border/80 shadow-sm transition-all">
      <div className="space-y-4 p-4 sm:p-5">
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
            <FolderHeart className="text-brand-orange h-4 w-4 shrink-0" />
            <Link
              href={`/collections/${collection.id}`}
              className="text-text hover:text-primary font-heading truncate text-sm font-bold tracking-tight transition-colors sm:text-base"
            >
              {collection.name}
            </Link>
            <span className="text-muted shrink-0 font-mono text-xs">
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

        {/* Featured First Item + Rest in Mini Strip */}
        {featuredItem && (
          <div className="space-y-2.5">
            {/* Featured Primary Cover Card */}
            <Link
              href={`/title/${featuredItem.slug}`}
              className="border-border/70 bg-surface-2/60 hover:bg-surface-2 group flex items-center gap-3.5 rounded-[var(--radius-button)] border p-2.5 transition-colors"
            >
              <GeneratedCover
                id={featuredItem.titleId}
                title={featuredItem.title}
                type={featuredItem.type}
                year={featuredItem.year}
                coverUrl={featuredItem.coverUrl}
                size="sm"
                aspectRatio="poster"
                showTypeBadge={false}
                showDetails={false}
                className="h-16 w-11 shrink-0 rounded shadow-xs transition-transform duration-200 group-hover:scale-[1.04]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <span className="text-muted block font-mono text-[10px] font-semibold tracking-wider uppercase">
                  Featured Title
                </span>
                <span className="text-text group-hover:text-primary block truncate text-sm font-bold">
                  {featuredItem.title}
                </span>
                <div className="flex items-center gap-2">
                  <TypeBadge type={featuredItem.type} size="sm" />
                  {featuredItem.year && (
                    <span className="text-muted font-mono text-[11px]">
                      {featuredItem.year}
                    </span>
                  )}
                </div>
              </div>
            </Link>

            {/* Remaining Titles in Small Strip */}
            {restItems.length > 0 && (
              <div className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-4">
                {restItems.map((item) => (
                  <Link
                    key={item.titleId}
                    href={`/title/${item.slug}`}
                    className="border-border/60 bg-surface-2/40 hover:bg-surface-2 group flex flex-col justify-between rounded-[var(--radius-button)] border p-1.5 transition-colors"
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
                      className="h-14 w-full rounded shadow-2xs transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <span className="text-text group-hover:text-primary mt-1.5 block truncate text-[11px] font-semibold">
                      {item.title}
                    </span>
                  </Link>
                ))}
              </div>
            )}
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
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
