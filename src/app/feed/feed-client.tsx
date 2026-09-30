"use client";

import * as React from "react";
import Link from "next/link";
import { FeedPost, FeedResult } from "@/features/feed/queries";
import { loadMoreFeedAction } from "@/features/feed/actions";
import { ReviewPostCard } from "@/components/feed/review-post-card";
import { CollectionPostCard } from "@/components/feed/collection-post-card";
import { BadgePostCard } from "@/components/feed/badge-post-card";
import { VerdictSharePostCard } from "@/components/feed/verdict-share-post-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Rss,
  MessageSquare,
  FolderHeart,
  Loader2,
  Compass,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface FeedClientProps {
  initialData: FeedResult;
  currentUserId?: string | null;
}

export function FeedClient({ initialData, currentUserId }: FeedClientProps) {
  const [posts, setPosts] = React.useState<FeedPost[]>(initialData.posts);
  const [nextCursor, setNextCursor] = React.useState<string | null>(
    initialData.nextCursor
  );
  const [hasMore, setHasMore] = React.useState(initialData.hasMore);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [filter, setFilter] = React.useState<"all" | "review" | "collection">(
    "all"
  );

  const filteredPosts = React.useMemo(() => {
    if (filter === "all") return posts;
    if (filter === "review")
      return posts.filter((p) => p.postType === "review");
    if (filter === "collection") {
      return posts.filter((p) => p.postType === "collection_share");
    }
    return posts;
  }, [posts, filter]);

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return;

    setIsLoadingMore(true);
    try {
      const res = await loadMoreFeedAction({ cursor: nextCursor, limit: 15 });
      if (res.success && res.data) {
        setPosts((prev) => [...prev, ...res.data!.posts]);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } catch (err) {
      console.error("Load more feed error:", err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Feed Filters & Stats Header */}
      <div className="border-border bg-surface flex flex-col justify-between gap-4 rounded-[var(--radius-panel)] border p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="bg-primary/15 border-primary/30 text-primary flex h-9 w-9 items-center justify-center rounded-[var(--radius-button)] border">
            <Rss className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-heading text-text text-sm font-bold tracking-tight">
              Community Feed
            </h2>
            <p className="text-text-secondary text-xs">
              Live reviews and curated collections across Kanon Light
            </p>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="bg-surface-2 border-border/80 flex items-center gap-1 rounded-[var(--radius-button)] border p-1">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "cursor-pointer rounded px-2.5 py-1 text-xs font-semibold transition-colors",
              filter === "all"
                ? "bg-surface text-text shadow-sm"
                : "text-muted hover:text-text"
            )}
          >
            All Activity
          </button>
          <button
            type="button"
            onClick={() => setFilter("review")}
            className={cn(
              "flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors",
              filter === "review"
                ? "bg-surface text-text shadow-sm"
                : "text-muted hover:text-text"
            )}
          >
            <MessageSquare className="h-3 w-3" />
            <span>Reviews</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter("collection")}
            className={cn(
              "flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors",
              filter === "collection"
                ? "bg-surface text-text shadow-sm"
                : "text-muted hover:text-text"
            )}
          >
            <FolderHeart className="h-3 w-3" />
            <span>Collections</span>
          </button>
        </div>
      </div>

      {/* Posts Stream */}
      {filteredPosts.length === 0 ? (
        <div className="border-border bg-surface space-y-4 rounded-[var(--radius-panel)] border p-8 text-center sm:p-12">
          <div className="bg-surface-2 border-border mx-auto flex h-12 w-12 items-center justify-center rounded-full border">
            <Compass className="text-primary h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-heading text-text text-base font-bold">
              {filter === "all"
                ? "Feed is Quiet Right Now"
                : `No ${filter === "review" ? "Reviews" : "Collections"} Yet`}
            </h3>
            <p className="text-muted mx-auto max-w-sm text-xs leading-relaxed">
              Be the first to rate a title, write a review, or curate a public
              collection to share with the community!
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Button asChild variant="primary" size="sm">
              <Link href="/browse">
                <span>Browse Catalog</span>
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            if (post.postType === "review") {
              return (
                <ReviewPostCard
                  key={post.id}
                  post={post}
                  currentUserId={currentUserId}
                />
              );
            }
            if (post.postType === "collection_share") {
              return (
                <CollectionPostCard
                  key={post.id}
                  post={post}
                  currentUserId={currentUserId}
                />
              );
            }
            if (post.postType === "verdict_share") {
              return (
                <VerdictSharePostCard
                  key={post.id}
                  post={post}
                  currentUserId={currentUserId}
                />
              );
            }
            if (post.postType === "badge") {
              return (
                <BadgePostCard
                  key={post.id}
                  post={post}
                  currentUserId={currentUserId}
                />
              );
            }
            return null;
          })}

          {/* Load More Button or Skeleton Loader */}
          {hasMore && (
            <div className="pt-2 text-center">
              <Button
                variant="secondary"
                size="default"
                onClick={handleLoadMore}
                disabled={isLoadingMore}
                className="bg-surface hover:bg-surface-2 border-border min-w-[140px]"
              >
                {isLoadingMore ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    <span>Loading...</span>
                  </>
                ) : (
                  <span>Load More Posts</span>
                )}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function FeedSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="border-border bg-surface space-y-3.5 rounded-[var(--radius-card)] border p-4 sm:p-5"
        >
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="space-y-1">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-2.5 w-16" />
            </div>
          </div>
          <Skeleton className="h-14 w-full rounded" />
          <Skeleton className="h-12 w-full rounded" />
        </div>
      ))}
    </div>
  );
}
