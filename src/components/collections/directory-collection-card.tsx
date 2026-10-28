"use client";

import * as React from "react";
import Link from "next/link";
import { FolderHeart, MessageSquare, Star } from "lucide-react";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { UserAvatar } from "@/components/ui/avatar";
import { FollowButton } from "@/components/profile/follow-button";
import type { DirectoryCollectionCard } from "@/features/collections/queries";

export interface DirectoryCollectionCardProps {
  collection: DirectoryCollectionCard;
  currentUserId?: string | null;
  isFeatured?: boolean;
}

export function DirectoryCollectionCardComponent({
  collection,
  currentUserId,
  isFeatured = false,
}: DirectoryCollectionCardProps) {
  const { previewItems } = collection;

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

          {/* Metadata counts */}
          <div className="text-muted flex items-center gap-3 pt-1 font-mono text-[11px]">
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
