"use client";

import * as React from "react";
import Link from "next/link";
import { TypeBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { FeedPost } from "@/features/feed/queries";
import { togglePostLikeAction } from "@/features/feed/actions";
import { FolderHeart } from "lucide-react";
import { PostCardShell } from "./post-card-shell";
import { LikeButton } from "./like-button";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";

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
  const { requireAuth } = useRequireAuth();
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
        className="border-border/60 bg-surface-2/60 hover:border-cyan/50 hover:bg-surface-2 group flex w-full items-start gap-3 rounded-xl border p-2.5 text-left transition-all"
      >
        {featuredItem ? (
          <div className="border-border/40 aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-lg border shadow-2xs">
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
          <div className="bg-cyan/15 border-cyan/30 text-cyan flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border">
            <FolderHeart className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <span className="text-text group-hover:text-cyan font-heading block truncate text-xs font-bold transition-colors">
            {collection.name}
          </span>
          <div className="text-muted flex items-center gap-1 font-mono text-[10px]">
            <FolderHeart className="text-cyan h-3 w-3" />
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

  const handleLikeToggle = () => {
    if (isLiking) return;

    requireAuth(async () => {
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
    });
  };

  const footerExtra = (
    <div className="flex items-center gap-3">
      <LikeButton
        hasLiked={hasLiked}
        likeCount={likeCount}
        onToggle={handleLikeToggle}
        disabled={isLiking || Boolean(isOwner)}
        ariaLabel={
          hasLiked ? "Unlike collection share" : "Like collection share"
        }
      />

      <div className="text-muted flex items-center gap-1.5 text-xs">
        <FolderHeart className="text-cyan h-3.5 w-3.5" />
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
      socialProof={post.socialProof}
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
              className="text-text hover:text-accent-fg font-heading truncate text-sm font-bold tracking-tight transition-colors sm:text-base"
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
              className="border-border/70 bg-surface-2/60 hover:bg-surface-2 group flex items-center gap-3.5 rounded-xl border p-2.5 transition-colors"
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
                className="h-16 w-11 shrink-0 rounded-lg shadow-xs transition-transform duration-200 group-hover:scale-[1.04]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <span className="text-muted block font-mono text-[10px] font-semibold tracking-wider uppercase">
                  Featured Title
                </span>
                <span className="text-text group-hover:text-accent-fg block truncate text-sm font-bold transition-colors">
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
                    className="border-border/60 bg-surface-2/40 hover:bg-surface-2 group flex flex-col justify-between rounded-lg border p-1.5 transition-colors"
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
                      className="h-14 w-full rounded-md shadow-2xs transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <span className="text-text group-hover:text-accent-fg mt-1.5 block truncate text-[11px] font-semibold transition-colors">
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
