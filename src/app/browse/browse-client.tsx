"use client";

import * as React from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Title } from "@/lib/types";
import { TitleGrid } from "@/components/ui/title-grid";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { GenreChip } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BookOpen, Loader2 } from "lucide-react";

export interface BrowseClientProps {
  initialItems: Title[];
  initialNextCursor: string | null;
  totalCount: number;
  genres: Array<{ id: string; slug: string; name: string; count: number }>;
  currentType: string;
  currentGenre: string;
  currentSort: string;
}

export function BrowseClient({
  initialItems,
  initialNextCursor,
  totalCount,
  genres,
  currentType,
  currentGenre,
  currentSort,
}: BrowseClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [extraItems, setExtraItems] = React.useState<Title[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(
    initialNextCursor
  );
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);

  const items = [...initialItems, ...extraItems];

  // Parse multi-selected genres
  const selectedGenres = React.useMemo(() => {
    if (!currentGenre || currentGenre === "all") return [];
    return currentGenre
      .split(",")
      .map((g) => g.trim().toLowerCase())
      .filter(Boolean);
  }, [currentGenre]);

  const updateFilters = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all" || value === "latest" || !value) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    params.delete("cursor"); // Reset cursor on filter change
    router.push(`${pathname}?${params.toString()}`);
  };

  const toggleGenre = (genreSlug: string) => {
    if (genreSlug === "all") {
      updateFilters("genre", "all");
      return;
    }

    let nextList: string[];
    if (selectedGenres.includes(genreSlug)) {
      nextList = selectedGenres.filter((s) => s !== genreSlug);
    } else {
      nextList = [...selectedGenres, genreSlug];
    }

    if (nextList.length === 0) {
      updateFilters("genre", "all");
    } else {
      updateFilters("genre", nextList.join(","));
    }
  };

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);

    try {
      const params = new URLSearchParams();
      if (currentType !== "all") params.set("type", currentType);
      if (currentGenre !== "all") params.set("genre", currentGenre);
      if (currentSort) params.set("sort", currentSort);
      params.set("cursor", nextCursor);

      const res = await fetch(`/api/catalog/browse?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load more");
      const data = await res.json();

      setExtraItems((prev) => [...prev, ...data.items]);
      setNextCursor(data.nextCursor);
    } catch (err) {
      console.error("Error loading more titles:", err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="font-heading text-text text-2xl font-black sm:text-3xl">
          Browse Catalog
        </h1>
        <p className="text-text-secondary text-xs sm:text-sm">
          Discover canonical anime, manga, and manhwa releases with
          high-performance cursor pagination.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="border-border bg-surface space-y-4 rounded-[var(--radius-panel)] border p-4">
        <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          {/* Type Filter */}
          <SegmentedControl
            options={[
              { value: "all", label: "All Formats" },
              { value: "anime", label: "Anime" },
              { value: "manga", label: "Manga" },
              { value: "manhwa", label: "Manhwa" },
            ]}
            value={currentType}
            onChange={(val) => updateFilters("type", val)}
          />

          {/* Sort Filter */}
          <div className="flex items-center gap-2">
            <span className="text-muted text-xs">Sort:</span>
            <select
              value={currentSort}
              onChange={(e) => updateFilters("sort", e.target.value)}
              className="bg-surface-2 border-border text-text focus:border-primary cursor-pointer rounded-[var(--radius-input)] border px-3 py-1.5 text-xs focus:outline-none"
            >
              <option value="latest">Recently Added</option>
              <option value="title">Alphabetical (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Genre Chips Bar */}
        <div className="border-border/60 flex flex-wrap items-center gap-1.5 border-t pt-3">
          <GenreChip
            genre="All Genres"
            selected={selectedGenres.length === 0}
            onClick={() => toggleGenre("all")}
          />
          {genres.map((g) => {
            const isSelected = selectedGenres.includes(g.slug);
            return (
              <GenreChip
                key={g.id}
                genre={`${g.name} (${g.count})`}
                selected={isSelected}
                onClick={() => toggleGenre(g.slug)}
              />
            );
          })}
        </div>
      </div>

      {/* Catalog Grid & States */}
      <div className="space-y-4">
        <div className="text-muted flex items-center justify-between font-mono text-xs">
          <span>
            Showing <strong className="text-text">{items.length}</strong> of{" "}
            <strong className="text-text">{totalCount}</strong> titles
          </span>
          {selectedGenres.length > 0 && (
            <button
              type="button"
              onClick={() => updateFilters("genre", "all")}
              className="text-primary text-[11px] hover:underline"
            >
              Clear Genre Filter ({selectedGenres.length})
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No Titles Found"
            description="No catalog items matched your current filter criteria."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push(pathname)}
              >
                Clear All Filters
              </Button>
            }
          />
        ) : (
          <>
            <TitleGrid items={items} />

            {nextCursor && (
              <div className="flex justify-center pt-6">
                <Button
                  variant="outline"
                  size="default"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="min-w-[180px] gap-2"
                >
                  {isLoadingMore ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading Next Page...
                    </>
                  ) : (
                    "Load More Titles"
                  )}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
