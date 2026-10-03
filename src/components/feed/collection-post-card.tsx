"use client";

import * as React from "react";
import Link from "next/link";
import { TypeBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { FeedPost } from "@/features/feed/queries";
import { togglePostLikeAction } from "@/features/feed/actions";
import { FolderHeart, Heart } from "lucide-react";
import { PostCardShell } from "./post-card-shell";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

export interface CollectionPostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
  variant?: "default" | "compact";
}

export function CollectionPostCard({
  post,
  currentUserId,
  variant = "default",
}: CollectionPostCardProps) {
  const { toast } = useToast();
  const collection = post.collection;

  const [hasLiked, setHasLiked] = React.useState(
    collection?.viewerHasLiked ?? false
  );
  const [likeCount, setLikeCount] = React.useState(collection?.likeCount ?? 0);
  const [isLiking, setIsLiking] = React.useState(false);

  if (!collection) return null;

  const [featuredItem, ...restItems] = collection.itemsPreview;
  const isOwner = currentUserId && post.author.id === currentUserId;

  if (variant === "compact") {
    return (
      <Link
        href={`/collections/${collection.id}`}
        className="border-border/80 bg-surface/90 hover:border-primary/50 hover:bg-surface group flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-button)] border p-2.5 text-left shadow-xs transition-all"
      >
        {featuredItem ? (
          <div className="aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-[var(--radius-button)] shadow-xs">
            <GeneratedCover
              id={featuredItem.titleId}
              title={featuredItem.title}
              type={featuredItem.type}
              year={featuredItem.year}
              coverUrl={featuredItem.coverUrl}
              size="xs"
              aspectRatio="poster"
              showTypeBadge={false}
              showDetails={false}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          </div>
        ) : (
          <div className="bg-brand-orange/15 border-brand-orange/30 text-brand-orange flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-button)] border">
            <FolderHeart className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <span className="text-text group-hover:text-primary font-heading block truncate text-xs font-bold transition-colors">
            {collection.name}
          </span>
          <div className="text-muted flex items-center gap-1 font-mono text-[10px]">
            <FolderHeart className="text-brand-orange h-3 w-3" />
            <span>
              {collection.itemCount}{" "}
              {collection.itemCount === 1 ? "title" : "titles"}
            </span>
          </div>
          {collection.description && (
            <p className="text-text-secondary line-clamp-2 text-[11px] leading-relaxed">
              {collection.description}
            </p>
          )}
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
        aria-label={
          hasLiked ? "Unlike collection share" : "Like collection share"
        }
      >
        <Heart
          className={cn("h-3.5 w-3.5", hasLiked && "text-rose fill-current")}
        />
        <span className="font-mono text-xs">{likeCount}</span>
      </button>

      <div className="text-muted flex items-center gap-1.5 text-xs">
        <FolderHeart className="text-brand-orange h-3.5 w-3.5" />
        <span className="font-mono text-[11px]">
          {collection.itemCount}{" "}
          {collection.itemCount === 1 ? "title" : "titles"}
        </span>
      </div>
    </div>
  );

  return (
    <PostCardShell
      postId={post.id}
      shareUrl={`/collections/${collection.id}`}
      author={post.author}
      createdAt={post.createdAt}
      postType="collection_share"
      footerExtra={footerExtra}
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
