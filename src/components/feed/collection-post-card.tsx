"use client";

import * as React from "react";
import Link from "next/link";
import { TypeBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { FeedPost } from "@/features/feed/queries";
import { FolderHeart } from "lucide-react";
import { PostCardShell } from "./post-card-shell";

export interface CollectionPostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
}

export function CollectionPostCard({ post }: CollectionPostCardProps) {
  const collection = post.collection;
  if (!collection) return null;

  const [featuredItem, ...restItems] = collection.itemsPreview;

  return (
    <PostCardShell
      author={post.author}
      createdAt={post.createdAt}
      postType="collection_share"
      footerExtra={
        <div className="text-muted flex items-center gap-1.5 text-xs">
          <FolderHeart className="text-brand-orange h-3.5 w-3.5" />
          <span className="font-mono text-[11px]">
            {collection.itemCount}{" "}
            {collection.itemCount === 1 ? "title" : "titles"}
          </span>
        </div>
      }
      footerCta={{
        label: "View Full Collection",
        href: `/collections/${collection.id}`,
      }}
    >
      <div className="space-y-3.5">
        {/* Collection Header & Description */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              href={`/collections/${collection.id}`}
              className="text-text hover:text-primary font-heading truncate text-sm font-bold tracking-tight transition-colors sm:text-base"
            >
              {collection.name}
            </Link>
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
                <span className="text-text group-hover:text-primary block truncate text-sm font-bold transition-colors">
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
                    <span className="text-text group-hover:text-primary mt-1.5 block truncate text-[11px] font-semibold transition-colors">
                      {item.title}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </PostCardShell>
  );
}
