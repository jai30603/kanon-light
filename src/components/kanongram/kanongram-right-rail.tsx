"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { FollowButton } from "@/components/profile/follow-button";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { TypeBadge } from "@/components/ui/badge";
import { Title } from "@/lib/types";
import { SuggestedProfile } from "@/features/follows/queries";
import { NewsItemDTO } from "@/features/news/queries";
import { Users, Tv, Newspaper, ArrowRight } from "lucide-react";
import { formatRelativeTime } from "@/components/feed/post-card-shell";
import { safeExternalHref } from "@/lib/urls";

export interface KanongramRightRailProps {
  suggestedUsers?: SuggestedProfile[];
  newReleases?: Title[];
  newsItems?: NewsItemDTO[];
  currentUserId?: string | null;
  onTabChange?: (
    tab: "community" | "news" | "people" | "trailers" | "chats"
  ) => void;
}

export function KanongramRightRail({
  suggestedUsers = [],
  newReleases = [],
  newsItems = [],
  currentUserId,
  onTabChange,
}: KanongramRightRailProps) {
  const hasSuggested =
    Boolean(currentUserId) && suggestedUsers && suggestedUsers.length > 0;
  const hasTrailers = newReleases && newReleases.length > 0;
  const hasNews = newsItems && newsItems.length > 0;

  // If there is zero data across all three sections, hide the rail completely
  if (!hasSuggested && !hasTrailers && !hasNews) {
    return null;
  }

  return (
    <aside className="hidden w-80 shrink-0 space-y-6 self-start lg:sticky lg:top-20 lg:block">
      {/* 1. SUGGESTED PEOPLE SECTION */}
      {hasSuggested && (
        <div className="glass rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs">
          <div className="border-border/60 mb-3 flex items-center justify-between border-b pb-2.5">
            <div className="flex items-center gap-2">
              <Users className="text-accent-fg h-4 w-4" />
              <h3 className="font-heading text-text text-xs font-bold tracking-wider uppercase">
                Suggested People
              </h3>
            </div>
            {onTabChange && (
              <button
                type="button"
                onClick={() => onTabChange("people")}
                className="text-text-secondary hover:text-text font-mono text-[10px] transition-colors"
              >
                Search all
              </button>
            )}
          </div>

          <div className="space-y-3">
            {suggestedUsers.slice(0, 4).map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between gap-2.5"
              >
                <Link
                  href={`/u/${user.username}`}
                  className="group flex min-w-0 items-center gap-2.5 focus:outline-none"
                >
                  <UserAvatar
                    username={user.username}
                    avatarColor={user.avatarColor}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <span className="text-text group-hover:text-accent-fg block truncate text-xs font-semibold transition-colors">
                      {user.displayName || user.username}
                    </span>
                    <span className="text-muted block truncate font-mono text-[10px]">
                      @{user.username}
                    </span>
                  </div>
                </Link>

                <FollowButton
                  targetUserId={user.id}
                  targetUsername={user.username}
                  isTargetPrivate={false}
                  initialIsFollowing={false}
                  initialIsPending={false}
                  currentUserId={currentUserId}
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                />
              </div>
            ))}
          </div>

          <div className="border-border/60 mt-3 border-t pt-2.5 text-center">
            {onTabChange ? (
              <button
                type="button"
                onClick={() => onTabChange("people")}
                className="text-text-secondary hover:text-accent-fg inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
              >
                <span>Find more members</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            ) : (
              <Link
                href="/kanongram?tab=people"
                className="text-text-secondary hover:text-accent-fg inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
              >
                <span>Find more members</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        </div>
      )}

      {/* 2. LATEST TRAILERS SECTION */}
      {hasTrailers && (
        <div className="glass rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs">
          <div className="border-border/60 mb-3 flex items-center justify-between border-b pb-2.5">
            <div className="flex items-center gap-2">
              <Tv className="text-accent-fg h-4 w-4" />
              <h3 className="font-heading text-text text-xs font-bold tracking-wider uppercase">
                New Trailers
              </h3>
            </div>
            {onTabChange ? (
              <button
                type="button"
                onClick={() => onTabChange("trailers")}
                className="text-text-secondary hover:text-text flex items-center gap-1 font-mono text-[10px] transition-colors"
              >
                <span>View all</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            ) : (
              <Link
                href="/kanongram?tab=trailers"
                className="text-text-secondary hover:text-text flex items-center gap-1 font-mono text-[10px] transition-colors"
              >
                <span>View all</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>

          <div className="space-y-3">
            {newReleases.slice(0, 3).map((title) => (
              <Link
                key={title.id}
                href={`/title/${title.slug}`}
                className="border-border/60 bg-surface-2/40 hover:bg-surface-2 group flex items-center gap-3 rounded-xl border p-2 transition-colors"
              >
                <div className="aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-lg shadow-2xs">
                  <GeneratedCover
                    id={title.id}
                    title={title.title}
                    type={title.type}
                    year={title.year}
                    coverUrl={title.coverImageUrl}
                    size="xs"
                    aspectRatio="poster"
                    showTypeBadge={false}
                    showDetails={false}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <span className="text-text group-hover:text-accent-fg block truncate text-xs font-semibold transition-colors">
                    {title.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <TypeBadge type={title.type} size="sm" />
                    {title.year && (
                      <span className="text-muted font-mono text-[10px]">
                        {title.year}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 3. LATEST NEWS SECTION */}
      {hasNews && (
        <div className="glass rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs">
          <div className="border-border/60 mb-3 flex items-center justify-between border-b pb-2.5">
            <div className="flex items-center gap-2">
              <Newspaper className="text-accent-fg h-4 w-4" />
              <h3 className="font-heading text-text text-xs font-bold tracking-wider uppercase">
                Latest Dispatches
              </h3>
            </div>
            {onTabChange && (
              <button
                type="button"
                onClick={() => onTabChange("news")}
                className="text-text-secondary hover:text-text flex items-center gap-1 font-mono text-[10px] transition-colors"
              >
                <span>All news</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="space-y-3">
            {newsItems.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="border-border/60 bg-surface-2/40 hover:bg-surface-2 rounded-xl border p-2.5 transition-colors"
              >
                <div className="mb-1 flex items-center justify-between gap-1.5 font-mono text-[10px]">
                  <span className="border-border/80 bg-surface text-muted py-0.2 rounded-sm border px-1.5 uppercase">
                    {item.sourceName}
                  </span>
                  <span className="text-muted">
                    {formatRelativeTime(item.publishedAt)}
                  </span>
                </div>
                {(() => {
                  const safeHref = safeExternalHref(item.sourceUrl);
                  return safeHref ? (
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer nofollow ugc"
                      className="text-text hover:text-accent-fg line-clamp-2 text-xs font-medium transition-colors"
                    >
                      {item.headline}
                    </a>
                  ) : (
                    <span className="text-text line-clamp-2 text-xs font-medium">
                      {item.headline}
                    </span>
                  );
                })()}
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
