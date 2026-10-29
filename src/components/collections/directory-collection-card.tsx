"use client";

import * as React from "react";
import Link from "next/link";
import { FolderHeart, MessageSquare, Star, Heart } from "lucide-react";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { UserAvatar } from "@/components/ui/avatar";
import { FollowButton } from "@/components/profile/follow-button";
import { SocialProofBadge } from "@/components/social/social-proof-badge";
import { toggleCollectionLikeAction } from "@/features/collections/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";
import type { DirectoryCollectionCard } from "@/features/collections/queries";
import type { SocialProofDisplay } from "@/features/social-proof/rules";
import { cn, formatCompactCount } from "@/lib/utils";

export interface DirectoryCollectionCardProps {
  collection: DirectoryCollectionCard;
  currentUserId?: string | null;
  isFeatured?: boolean;
  socialProof?: SocialProofDisplay | null;
}

export function DirectoryCollectionCardComponent({
  collection,
  currentUserId,
  isFeatured = false,
  socialProof,
}: DirectoryCollectionCardProps) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const { previewItems } = collection;

  const [isLiked, setIsLiked] = React.useState(
    Boolean(collection.viewerHasLiked)
  );
  const [likeCount, setLikeCount] = React.useState(collection.likeCount ?? 0);
  const [isLiking, setIsLiking] = React.useState(false);

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    requireAuth(async () => {
      if (isLiking) return;
      const nextLiked = !isLiked;
      setIsLiked(nextLiked);
      setLikeCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));
      setIsLiking(true);

      try {
        const res = await toggleCollectionLikeAction({
          collectionId: collection.id,
        });
        if (res.success && res.data) {
          setIsLiked(res.data.liked);
          setLikeCount(res.data.likeCount);
        } else {
          setIsLiked(!nextLiked);
          setLikeCount((prev) =>
            nextLiked ? Math.max(0, prev - 1) : prev + 1
          );
          toast({
            title: "Action Failed",
            description: res.error || "Failed to update like status.",
            type: "danger",
          });
        }
      } catch {
        setIsLiked(!nextLiked);
        setLikeCount((prev) => (nextLiked ? Math.max(0, prev - 1) : prev + 1));
        toast({ title: "Network error", type: "danger" });
      } finally {
        setIsLiking(false);
      }
    }, "/collections");
  };

  return (
    <article className="border-border bg-surface-2 group hover:border-border/80 flex flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border transition-all duration-200">
      <div>
        {/* Cover Collage Container */}
        <Link
          href={`/collections/${collection.id}`}
          className="focus-visible:ring-ring border-border/40 bg-surface relative block aspect-[16/10] w-full overflow-hidden rounded-t-[19px] border-b focus:outline-none focus-visible:ring-2"
          aria-label={`View collection: ${collection.name}`}
        >
          {previewItems.length >= 4 ? (
            <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-0.5">
              {previewItems.slice(0, 4).map((item) => (
                <div
                  key={item.titleId}
                  className="relative h-full w-full overflow-hidden"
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
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              ))}
            </div>
          ) : previewItems.length === 3 ? (
            <div className="grid h-full w-full grid-cols-2 gap-0.5">
              <div className="relative h-full w-full overflow-hidden">
                <GeneratedCover
                  id={previewItems[0].titleId}
                  title={previewItems[0].title}
                  type={previewItems[0].type}
                  year={previewItems[0].year}
                  coverUrl={previewItems[0].coverUrl}
                  size="xs"
                  aspectRatio="poster"
                  showTypeBadge={false}
                  showDetails={false}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="grid h-full w-full grid-rows-2 gap-0.5">
                {previewItems.slice(1, 3).map((item) => (
                  <div
                    key={item.titleId}
                    className="relative h-full w-full overflow-hidden"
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
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : previewItems.length === 2 ? (
            <div className="grid h-full w-full grid-cols-2 gap-0.5">
              {previewItems.map((item) => (
                <div
                  key={item.titleId}
                  className="relative h-full w-full overflow-hidden"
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
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              ))}
            </div>
          ) : previewItems.length === 1 ? (
            <div className="relative h-full w-full overflow-hidden">
              <GeneratedCover
                id={previewItems[0].titleId}
                title={previewItems[0].title}
                type={previewItems[0].type}
                year={previewItems[0].year}
                coverUrl={previewItems[0].coverUrl}
                size="xs"
                aspectRatio="poster"
                showTypeBadge={false}
                showDetails={false}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
          ) : (
            <div className="bg-surface-2 flex h-full w-full items-center justify-center">
              <FolderHeart className="text-muted/40 h-10 w-10" />
            </div>
          )}

          {/* Featured pill overlay */}
          {isFeatured && (
            <div className="absolute top-2.5 left-2.5">
              <span className="bg-accent-soft text-accent-fg border-accent-fg/30 flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold shadow-xs">
                <Star className="h-3 w-3 fill-current" />
                Featured
              </span>
            </div>
          )}
        </Link>

        {/* Card Body */}
        <div className="space-y-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <Link
              href={`/collections/${collection.id}`}
              className="text-text hover:text-accent-fg font-heading line-clamp-1 text-sm font-bold tracking-tight transition-colors sm:text-base"
            >
              {collection.name}
            </Link>
          </div>

          {collection.description ? (
            <p className="text-text-secondary line-clamp-2 text-xs leading-relaxed">
              {collection.description}
            </p>
          ) : (
            <p className="text-muted/60 text-xs italic">
              No description provided
            </p>
          )}

          {/* Metadata counts & Likes */}
          <div className="text-muted flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px]">
            {(() => {
              const formattedLikes = formatCompactCount(likeCount);
              const showLikes = likeCount > 0;
              const fullLikesText = `${likeCount.toLocaleString()} ${likeCount === 1 ? "like" : "likes"}`;
              return (
                <button
                  type="button"
                  onClick={handleLike}
                  disabled={isLiking}
                  title={fullLikesText}
                  aria-label={`${isLiked ? "Unlike collection" : "Like collection"}${showLikes ? ` (${fullLikesText})` : ""}`}
                  className={cn(
                    "focus-visible:ring-ring hover:text-danger flex min-h-[36px] items-center gap-1 rounded px-1 transition-colors focus:outline-none focus-visible:ring-1",
                    isLiked ? "text-danger font-semibold" : "text-muted"
                  )}
                >
                  <Heart
                    className={cn(
                      "h-3.5 w-3.5",
                      isLiked && "text-danger fill-current"
                    )}
                  />
                  {showLikes && <span>{formattedLikes}</span>}
                </button>
              );
            })()}

            <div className="flex items-center gap-1">
              <FolderHeart className="text-accent-fg h-3.5 w-3.5" />
              <span>
                {collection.itemCount}{" "}
                {collection.itemCount === 1 ? "title" : "titles"}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5" />
              <span>
                {collection.commentCount}{" "}
                {collection.commentCount === 1 ? "comment" : "comments"}
              </span>
            </div>
          </div>

          {/* Social Proof Badge */}
          {socialProof && (
            <div className="border-border/40 border-t pt-2">
              <SocialProofBadge proof={socialProof} />
            </div>
          )}
        </div>
      </div>

      {/* Card Footer: Creator info + Follow button */}
      <div className="border-border/60 bg-surface/50 flex items-center justify-between gap-2 border-t px-4 py-3">
        <Link
          href={`/u/${collection.owner.username}`}
          className="focus-visible:ring-ring flex min-w-0 items-center gap-2 rounded-lg py-1 focus:outline-none focus-visible:ring-2"
          aria-label={`View profile of ${collection.owner.displayName || collection.owner.username}`}
        >
          <UserAvatar
            username={collection.owner.username}
            avatarColor={collection.owner.avatarColor}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <span className="text-text hover:text-accent-fg font-heading block truncate text-xs font-semibold transition-colors">
              {collection.owner.displayName || collection.owner.username}
            </span>
            <span className="text-muted block truncate font-mono text-[10px]">
              @{collection.owner.username}
            </span>
          </div>
        </Link>

        {/* Follow button */}
        {collection.viewerFollowStatus !== "self" && (
          <div className="shrink-0">
            <FollowButton
              targetUserId={collection.owner.id}
              targetUsername={collection.owner.username}
              isTargetPrivate={false}
              initialIsFollowing={collection.viewerFollowStatus === "following"}
              initialIsPending={collection.viewerFollowStatus === "requested"}
              currentUserId={currentUserId}
              size="sm"
            />
          </div>
        )}
      </div>
    </article>
  );
}
