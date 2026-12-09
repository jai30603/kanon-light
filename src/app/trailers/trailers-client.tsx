"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Title, MediaType } from "@/lib/types";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { TypeBadge, GenreChip } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { loadMoreTrailersAction } from "@/features/catalog/actions";
import { Play, Tv, X, Loader2, ArrowRight, Flame } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  StaggerList,
  PressableCard,
  usePrefersReducedMotion,
} from "@/components/motion";
import { cn } from "@/lib/utils";
import { logger } from "@/lib/logger";

export interface TrailersClientProps {
  initialItems: Title[];
  initialNextCursor: string | null;
  totalCount: number;
  currentType?: string;
  newReleases?: Title[];
  isEmbedded?: boolean;
}

export function TrailersClient({
  initialItems,
  initialNextCursor,
  totalCount,
  currentType = "all",
  newReleases = [],
  isEmbedded = false,
}: TrailersClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [loadedMore, setLoadedMore] = React.useState<{
    type: string;
    items: Title[];
    nextCursor: string | null;
  } | null>(null);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [activePlayingId, setActivePlayingId] = React.useState<string | null>(
    null
  );
  const prefersReduced = usePrefersReducedMotion();

  const activeLoaded = loadedMore?.type === currentType ? loadedMore : null;
  const items = activeLoaded
    ? [...initialItems, ...activeLoaded.items]
    : initialItems;
  const nextCursor = activeLoaded ? activeLoaded.nextCursor : initialNextCursor;

  const handleTypeChange = (type: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (type === "all" || !type) {
      params.delete("type");
    } else {
      params.set("type", type);
    }
    params.delete("cursor");
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return;

    setIsLoadingMore(true);
    try {
      const mediaType =
        currentType && currentType !== "all"
          ? (currentType as MediaType)
          : undefined;

      const res = await loadMoreTrailersAction({
        cursor: nextCursor,
        type: mediaType,
        limit: 16,
      });

      if (res.success && res.data) {
        const loaded = res.data;
        setLoadedMore((prev) => ({
          type: currentType,
          items: [
            ...(prev?.type === currentType ? prev.items : []),
            ...loaded.items,
          ],
          nextCursor: loaded.nextCursor,
        }));
      }
    } catch (err) {
      logger.error("Failed to load more trailers", err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header Hub (only shown if not embedded) */}
      {!isEmbedded && (
        <div className="glass rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-accent-soft border-border text-accent-fg flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-xs">
                <Tv className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-heading text-text text-xl font-bold tracking-tight sm:text-2xl">
                    Official Trailers & PVs
                  </h1>
                  <span className="border-border/80 bg-surface-2 text-muted hidden rounded-full px-2.5 py-0.5 font-mono text-[10px] sm:inline-block">
                    {totalCount} {totalCount === 1 ? "trailer" : "trailers"}
                  </span>
                </div>
                <p className="text-text-secondary text-xs sm:text-sm">
                  Watch promotional videos and official teasers for anime and
                  manga releases
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1. "NEW RELEASES" SECTION (Shown only when newReleases has items) */}
      {newReleases && newReleases.length > 0 && (
        <div className="space-y-3.5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <div className="bg-accent-soft text-accent-fg flex h-6 w-6 items-center justify-center rounded-lg">
                <Flame className="h-3.5 w-3.5 fill-current" />
              </div>
              <h2 className="font-heading text-text text-base font-bold sm:text-lg">
                New Releases
              </h2>
              <span className="border-border bg-accent-soft text-accent-fg rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase">
                New
              </span>
            </div>
            <p
              className="text-muted text-xs"
              title="Recently added to Kanon Light catalog (first discovered within 30 days)"
            >
              Recently added to Kanon Light (within 30 days)
            </p>
          </div>

          <StaggerList className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {newReleases.map((item) => {
              const isPlaying = activePlayingId === `new-${item.id}`;

              return (
                <PressableCard
                  key={`new-${item.id}`}
                  hoverScale={1.015}
                  elevation="sm"
                  className="h-full"
                >
                  <div className="glass hover:border-border/80 relative flex h-full flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs transition-all">
                    {/* Visual Area */}
                    <div className="bg-surface-2 relative aspect-video w-full overflow-hidden">
                      <AnimatePresence mode="wait" initial={false}>
                        {isPlaying ? (
                          <motion.div
                            key="player"
                            initial={
                              prefersReduced
                                ? false
                                : { opacity: 0, scale: 0.94 }
                            }
                            animate={{ opacity: 1, scale: 1 }}
                            exit={
                              prefersReduced
                                ? undefined
                                : { opacity: 0, scale: 0.94 }
                            }
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 28,
                            }}
                            className="relative h-full w-full bg-black"
                          >
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/${item.trailerYoutubeId}?autoplay=1&enablejsapi=1`}
                              title={`${item.title} Official Trailer`}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                              allowFullScreen
                              className="absolute inset-0 h-full w-full border-0"
                            />
                            <button
                              type="button"
                              onClick={() => setActivePlayingId(null)}
                              className="bg-background/80 hover:bg-background text-text absolute top-2 right-2 z-10 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full backdrop-blur-xs transition-colors"
                              aria-label="Close player"
                              title="Close player"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="preview"
                            initial={prefersReduced ? false : { opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={prefersReduced ? undefined : { opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="relative h-full w-full"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setActivePlayingId(`new-${item.id}`)
                              }
                              className="group relative block h-full w-full cursor-pointer text-left focus:outline-none"
                              aria-label={`Play trailer for ${item.title}`}
                            >
                              <GeneratedCover
                                id={item.id}
                                title={item.title}
                                type={item.type}
                                year={item.year}
                                format={item.format}
                                coverUrl={item.coverImageUrl}
                                size="md"
                                aspectRatio="wide"
                                showTypeBadge={false}
                                showDetails={false}
                                className="h-full w-full"
                              />

                              {/* Play Button Overlay Scrim */}
                              <div className="bg-background/30 group-hover:bg-background/50 absolute inset-0 flex items-center justify-center transition-colors">
                                <div className="bg-primary text-primary-foreground flex h-11 w-11 items-center justify-center rounded-full shadow-xl transition-transform group-hover:scale-110">
                                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                                </div>
                              </div>

                              {/* Top Badges */}
                              <div className="absolute top-2 left-2 flex items-center gap-1.5">
                                <TypeBadge type={item.type} size="sm" />
                                <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase shadow-xs">
                                  New
                                </span>
                              </div>
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Card Content & Details */}
                    <div className="flex flex-1 flex-col justify-between p-3.5">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 font-mono text-[10px]">
                          {item.year && (
                            <span className="text-text-secondary border-border bg-surface-2 rounded-full border px-2 py-0.5">
                              {item.year}
                            </span>
                          )}
                          <span className="text-success border-success/30 bg-success/15 rounded-full border px-2 py-0.5 capitalize">
                            {item.status}
                          </span>
                        </div>

                        <Link
                          href={`/title/${item.slug}`}
                          className="text-text hover:text-accent-fg group font-heading line-clamp-1 block text-sm font-bold tracking-tight transition-colors"
                        >
                          {item.title}
                        </Link>
                      </div>

                      {/* Actions Bottom Bar */}
                      <div className="border-border/60 mt-3 flex items-center justify-between border-t pt-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setActivePlayingId(
                              isPlaying ? null : `new-${item.id}`
                            )
                          }
                          className="text-accent-fg hover:text-accent-fg/80 flex cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold transition-colors"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>{isPlaying ? "Stop" : "Play"}</span>
                        </button>

                        <Link
                          href={`/title/${item.slug}`}
                          className="text-muted hover:text-text flex items-center gap-1 text-[11px] transition-colors"
                        >
                          <span>Details</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </PressableCard>
              );
            })}
          </StaggerList>
        </div>
      )}

      {/* 2. "ALL TRAILERS" SECTION */}
      <div className="space-y-4">
        {/* Section Header & Type Filter Bar */}
        <div className="glass flex flex-col justify-between gap-3 rounded-[var(--radius-card)] border p-3.5 shadow-[inset_0_1px_0_var(--glass-highlight)] sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <h3 className="font-heading text-text text-sm font-bold">
              All Trailers
            </h3>
            <span className="border-border/80 bg-surface-2 text-muted rounded-full px-2 py-0.5 font-mono text-[10px]">
              {totalCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            <div className="bg-surface-2 border-border flex items-center rounded-full border p-1 shadow-xs">
              <button
                type="button"
                onClick={() => handleTypeChange("all")}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  !currentType || currentType === "all"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted hover:text-text"
                )}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("anime")}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  currentType === "anime"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted hover:text-text"
                )}
              >
                Anime
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("manga")}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  currentType === "manga"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted hover:text-text"
                )}
              >
                Manga
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("manhwa")}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  currentType === "manhwa"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted hover:text-text"
                )}
              >
                Manhwa
              </button>
            </div>

            <span className="text-muted font-mono text-xs">
              Showing {items.length} of {totalCount}
            </span>
          </div>
        </div>

        {/* Grid of Trailer Cards */}
        {items.length === 0 ? (
          <EmptyState
            icon={Tv}
            title="No trailers found"
            description={
              currentType && currentType !== "all" && currentType !== "anime"
                ? `Currently there are no official trailers recorded for ${currentType}. Try switching to 'Anime' or 'All Types'.`
                : "No titles with official YouTube trailers are currently available."
            }
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleTypeChange("all")}
              >
                View All Trailers
              </Button>
            }
          />
        ) : (
          <StaggerList className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => {
              const isPlaying = activePlayingId === item.id;

              return (
                <PressableCard
                  key={item.id}
                  hoverScale={1.015}
                  elevation="sm"
                  className="h-full"
                >
                  <div className="glass hover:border-border/80 flex h-full flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs transition-all">
                    {/* Visual Area: Video player when playing, or GeneratedCover with play button */}
                    <div className="bg-surface-2 relative aspect-video w-full overflow-hidden">
                      <AnimatePresence mode="wait" initial={false}>
                        {isPlaying ? (
                          <motion.div
                            key="player"
                            initial={
                              prefersReduced
                                ? false
                                : { opacity: 0, scale: 0.94 }
                            }
                            animate={{ opacity: 1, scale: 1 }}
                            exit={
                              prefersReduced
                                ? undefined
                                : { opacity: 0, scale: 0.94 }
                            }
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 28,
                            }}
                            className="relative h-full w-full bg-black"
                          >
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/${item.trailerYoutubeId}?autoplay=1&enablejsapi=1`}
                              title={`${item.title} Official Trailer`}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                              allowFullScreen
                              className="absolute inset-0 h-full w-full border-0"
                            />
                            <button
                              type="button"
                              onClick={() => setActivePlayingId(null)}
                              className="bg-background/80 hover:bg-background text-text absolute top-2 right-2 z-10 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full backdrop-blur-xs transition-colors"
                              aria-label="Close player"
                              title="Close player"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="preview"
                            initial={prefersReduced ? false : { opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={prefersReduced ? undefined : { opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="relative h-full w-full"
                          >
                            <button
                              type="button"
                              onClick={() => setActivePlayingId(item.id)}
                              className="group relative block h-full w-full cursor-pointer text-left focus:outline-none"
                              aria-label={`Play trailer for ${item.title}`}
                            >
                              <GeneratedCover
                                id={item.id}
                                title={item.title}
                                type={item.type}
                                year={item.year}
                                format={item.format}
                                coverUrl={item.coverImageUrl}
                                size="md"
                                aspectRatio="wide"
                                showTypeBadge={false}
                                showDetails={false}
                                className="h-full w-full"
                              />

                              {/* Play Button Overlay Scrim */}
                              <div className="bg-background/30 group-hover:bg-background/50 absolute inset-0 flex items-center justify-center transition-colors">
                                <div className="bg-primary text-primary-foreground flex h-12 w-12 items-center justify-center rounded-full shadow-xl transition-transform group-hover:scale-110">
                                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                                </div>
                              </div>

                              {/* Top Type Badge Overlay */}
                              <div className="absolute top-2.5 left-2.5">
                                <TypeBadge type={item.type} size="sm" />
                              </div>
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Card Content & Details */}
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          {item.year && (
                            <span className="text-text-secondary border-border bg-surface-2 rounded-md border px-1.5 py-0.5">
                              {item.year}
                            </span>
                          )}
                          {item.format && (
                            <span className="text-muted border-border bg-surface-2 rounded-md border px-1.5 py-0.5">
                              {item.format}
                            </span>
                          )}
                          <span className="text-success border-success/30 bg-success/15 rounded-md border px-1.5 py-0.5 capitalize">
                            {item.status}
                          </span>
                        </div>

                        <Link
                          href={`/title/${item.slug}`}
                          className="text-text hover:text-accent-fg group font-heading line-clamp-1 block text-sm font-bold tracking-tight transition-colors"
                        >
                          {item.title}
                        </Link>

                        {item.genres && item.genres.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {item.genres.slice(0, 3).map((g) => (
                              <GenreChip key={g} genre={g} />
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Actions Bottom Bar */}
                      <div className="border-border/60 mt-4 flex items-center justify-between border-t pt-3">
                        <button
                          type="button"
                          onClick={() =>
                            setActivePlayingId(isPlaying ? null : item.id)
                          }
                          className="text-accent-fg hover:text-accent-fg/80 flex cursor-pointer items-center gap-1 font-mono text-xs font-semibold transition-colors"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>{isPlaying ? "Stop" : "Play Trailer"}</span>
                        </button>

                        <Link
                          href={`/title/${item.slug}`}
                          className="text-muted hover:text-text flex items-center gap-1 text-xs transition-colors"
                        >
                          <span>Details</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </PressableCard>
              );
            })}
          </StaggerList>
        )}

        {/* Load More Button */}
        {nextCursor && (
          <div className="pt-4 text-center">
            <Button
              type="button"
              onClick={handleLoadMore}
              disabled={isLoadingMore}
              variant="outline"
              className="w-full sm:w-auto"
            >
              {isLoadingMore ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Loading more trailers...</span>
                </>
              ) : (
                <span>Load More Trailers</span>
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
