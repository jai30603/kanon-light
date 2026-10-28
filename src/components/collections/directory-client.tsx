"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  FolderHeart,
  Sparkles,
  Loader2,
  X,
  SlidersHorizontal,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DirectoryCollectionCardComponent } from "./directory-collection-card";
import { loadCollectionsDirectoryAction } from "@/features/collections/actions";
import type {
  DirectoryCollectionCard,
  DirectorySort,
} from "@/features/collections/queries";
import type { SocialProofDisplay } from "@/features/social-proof/rules";
import type { MediaType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { logger } from "@/lib/logger";

export interface DirectoryClientProps {
  initialCollections: DirectoryCollectionCard[];
  featuredCollections: DirectoryCollectionCard[];
  initialNextCursor: string | null;
  initialHasMore: boolean;
  currentUserId?: string | null;
  initialQuery?: string;
  initialMediaType?: MediaType;
  initialSort?: DirectorySort;
  socialProofMap?: Record<string, SocialProofDisplay>;
}

const MEDIA_TYPES: Array<{ value: MediaType | "all"; label: string }> = [
  { value: "all", label: "All Types" },
  { value: "anime", label: "Anime" },
  { value: "manga", label: "Manga" },
  { value: "manhwa", label: "Manhwa" },
  { value: "novel", label: "Novels" },
];

const SORT_OPTIONS: Array<{ value: DirectorySort; label: string }> = [
  { value: "newest", label: "Newest" },
  { value: "titles", label: "Most Titles" },
  { value: "discussed", label: "Most Discussed" },
];

export function DirectoryClient({
  initialCollections,
  featuredCollections,
  initialNextCursor,
  initialHasMore,
  currentUserId,
  initialQuery = "",
  initialMediaType,
  initialSort = "newest",
  socialProofMap,
}: DirectoryClientProps) {
  const router = useRouter();

  // Filter state
  const [search, setSearch] = React.useState(initialQuery);
  const [selectedMediaType, setSelectedMediaType] = React.useState<
    MediaType | "all"
  >(initialMediaType || "all");
  const [selectedSort, setSelectedSort] =
    React.useState<DirectorySort>(initialSort);

  // List and pagination state
  const [collections, setCollections] =
    React.useState<DirectoryCollectionCard[]>(initialCollections);
  const [nextCursor, setNextCursor] = React.useState<string | null>(
    initialNextCursor
  );
  const [hasMore, setHasMore] = React.useState(initialHasMore);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);

  // Push URL search params when filters change
  const applyFilters = React.useCallback(
    (
      newQuery: string,
      newMediaType: MediaType | "all",
      newSort: DirectorySort
    ) => {
      const params = new URLSearchParams();
      if (newQuery.trim()) params.set("q", newQuery.trim());
      if (newMediaType && newMediaType !== "all") {
        params.set("type", newMediaType);
      }
      if (newSort && newSort !== "newest") {
        params.set("sort", newSort);
      }

      const queryString = params.toString();
      router.replace(
        queryString ? `/collections?${queryString}` : "/collections",
        { scroll: false }
      );
    },
    [router]
  );

  // Debounced search effect
  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== initialQuery) {
        applyFilters(search, selectedMediaType, selectedSort);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [search, selectedMediaType, selectedSort, initialQuery, applyFilters]);

  const handleMediaTypeChange = (type: MediaType | "all") => {
    setSelectedMediaType(type);
    applyFilters(search, type, selectedSort);
  };

  const handleSortChange = (sort: DirectorySort) => {
    setSelectedSort(sort);
    applyFilters(search, selectedMediaType, sort);
  };

  const handleClearFilters = () => {
    setSearch("");
    setSelectedMediaType("all");
    setSelectedSort("newest");
    router.replace("/collections", { scroll: false });
  };

  // Load more pagination
  const handleLoadMore = async () => {
    if (!hasMore || !nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);

    try {
      const res = await loadCollectionsDirectoryAction({
        q: search.trim() || undefined,
        mediaType: selectedMediaType !== "all" ? selectedMediaType : undefined,
        sort: selectedSort,
        cursor: nextCursor,
        limit: 24,
      });

      if (res.success && res.data) {
        setCollections((prev) => [...prev, ...res.data!.collections]);
        setNextCursor(res.data.nextCursor);
        setHasMore(res.data.hasMore);
      }
    } catch (err) {
      logger.error("Failed to load more collections", err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Is viewing in default state (no search, no filter, default sort)
  const isDefaultView =
    !search.trim() && selectedMediaType === "all" && selectedSort === "newest";

  const showFeaturedStrip = isDefaultView && featuredCollections.length > 0;

  return (
    <div className="space-y-8">
      {/* Header and Hero Banner */}
      <div className="border-border bg-surface-2/40 relative overflow-hidden rounded-[var(--radius-card)] border p-6 sm:p-8">
        <div className="relative z-10 max-w-2xl space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="bg-accent-soft text-accent-fg border-accent-fg/30 flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold">
              <FolderHeart className="h-3.5 w-3.5" />
              Community Curations
            </span>
          </div>

          <h1 className="font-heading text-text text-2xl font-bold tracking-tight sm:text-3xl">
            Collections Directory
          </h1>

          <p className="text-text-secondary text-xs leading-relaxed sm:text-sm">
            Discover curated media libraries, themed watchlists, and community
            rankings created by anime, manga, and manhwa fans.
          </p>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Accessible Search Bar */}
          <div className="relative flex-1">
            <label htmlFor="collections-search-input" className="sr-only">
              Search collections or creators
            </label>
            <Search className="text-muted absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2" />
            <Input
              id="collections-search-input"
              type="text"
              placeholder="Search collections by title, description, or creator..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 pl-9.5 text-xs sm:text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search query"
                className="text-muted hover:text-text absolute top-1/2 right-3 -translate-y-1/2 p-0.5"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <SlidersHorizontal className="text-muted h-3.5 w-3.5" />
            <span className="text-muted font-mono text-xs font-semibold">
              Sort:
            </span>
            <div className="bg-surface-2 border-border flex items-center rounded-full border p-0.5">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSortChange(opt.value)}
                  className={cn(
                    "focus-visible:ring-ring rounded-full px-3 py-1 font-mono text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2",
                    selectedSort === opt.value
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted hover:text-text"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Media Type Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {MEDIA_TYPES.map((type) => {
            const isSelected = selectedMediaType === type.value;
            return (
              <button
                key={type.value}
                type="button"
                onClick={() => handleMediaTypeChange(type.value)}
                className={cn(
                  "focus-visible:ring-ring flex min-h-[44px] items-center rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 sm:min-h-[36px]",
                  isSelected
                    ? "bg-primary text-primary-foreground font-bold shadow-xs"
                    : "border-border bg-surface-2 text-muted hover:bg-elevated hover:text-text border"
                )}
              >
                {type.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Admin Featured Strip (Only displayed on default unfiltered view) */}
      {showFeaturedStrip && (
        <section aria-label="Featured Collections" className="space-y-4 pt-2">
          <div className="flex items-center gap-2">
            <Sparkles className="text-accent-fg h-4 w-4" />
            <h2 className="font-heading text-text text-lg font-bold">
              Featured Curations
            </h2>
            <span className="bg-accent-soft text-accent-fg border-accent-fg/30 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold">
              Staff Picks
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredCollections.map((col) => (
              <DirectoryCollectionCardComponent
                key={`featured-${col.id}`}
                collection={col}
                currentUserId={currentUserId}
                isFeatured
                socialProof={socialProofMap?.[col.id]}
              />
            ))}
          </div>
        </section>
      )}

      {/* Main Directory Listing */}
      <section aria-label="Collections Directory" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-text text-lg font-bold">
            {isDefaultView ? "All Collections" : "Search Results"}
          </h2>
          <span className="text-muted font-mono text-xs">
            {collections.length}{" "}
            {collections.length === 1 ? "collection" : "collections"}
          </span>
        </div>

        {collections.length === 0 ? (
          <EmptyState
            icon={FolderHeart}
            title="No collections found"
            description={
              search.trim() || selectedMediaType !== "all"
                ? "No collections match your search criteria. Try adjusting your filters."
                : "No public collections are available yet. Create one from your profile to be the first!"
            }
            action={
              search.trim() || selectedMediaType !== "all" ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearFilters}
                  className="rounded-full text-xs font-semibold"
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {collections.map((col) => (
              <DirectoryCollectionCardComponent
                key={col.id}
                collection={col}
                currentUserId={currentUserId}
                socialProof={socialProofMap?.[col.id]}
              />
            ))}
          </div>
        )}

        {/* Load More Button */}
        {hasMore && (
          <div className="flex justify-center pt-6 pb-4">
            <Button
              variant="outline"
              size="default"
              disabled={isLoadingMore}
              onClick={handleLoadMore}
              className="border-border hover:bg-surface-2 min-h-[44px] rounded-full px-8 text-xs font-semibold"
            >
              {isLoadingMore ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading collections...
                </>
              ) : (
                "Load more collections"
              )}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
