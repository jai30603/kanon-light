"use client";

import * as React from "react";
import { MOCK_TITLES } from "@/lib/mock/data";
import { TitleGrid } from "@/components/ui/title-grid";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { GenreChip } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

export default function BrowsePage() {
  const [selectedType, setSelectedType] = React.useState<string>("all");
  const [selectedGenre, setSelectedGenre] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState<string>("");

  const allGenres = Array.from(new Set(MOCK_TITLES.flatMap((t) => t.genres)));

  const filteredTitles = React.useMemo(() => {
    return MOCK_TITLES.filter((title) => {
      if (selectedType !== "all" && title.type !== selectedType) {
        return false;
      }
      if (selectedGenre !== "all" && !title.genres.includes(selectedGenre)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = title.title.toLowerCase().includes(q);
        const matchNative = title.nativeTitle.toLowerCase().includes(q);
        if (!matchTitle && !matchNative) return false;
      }
      return true;
    });
  }, [selectedType, selectedGenre, searchQuery]);

  return (
    <div className="bg-background w-full flex-1 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="space-y-1">
          <h1 className="font-heading text-text text-2xl font-black sm:text-3xl">
            Browse Catalog
          </h1>
          <p className="text-text-secondary text-xs sm:text-sm">
            Filter through anime, manga, and manhwa releases.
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
              value={selectedType}
              onChange={setSelectedType}
            />

            {/* Instant Filter Search */}
            <div className="relative w-full max-w-xs">
              <Search className="text-muted absolute top-2.5 left-3 h-4 w-4" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by title..."
                className="pl-9"
              />
            </div>
          </div>

          {/* Genre Chips Bar */}
          <div className="border-border/60 flex flex-wrap items-center gap-1.5 border-t pt-2">
            <GenreChip
              genre="All Genres"
              selected={selectedGenre === "all"}
              onClick={() => setSelectedGenre("all")}
            />
            {allGenres.map((g) => (
              <GenreChip
                key={g}
                genre={g}
                selected={selectedGenre === g}
                onClick={() => setSelectedGenre(g)}
              />
            ))}
          </div>
        </div>

        {/* Catalog Grid */}
        <div className="space-y-3">
          <div className="text-muted flex items-center justify-between text-xs">
            <span>
              Showing{" "}
              <strong className="text-text">{filteredTitles.length}</strong>{" "}
              titles
            </span>
          </div>

          {filteredTitles.length === 0 ? (
            <div className="border-border bg-surface text-muted rounded-[var(--radius-card)] border border-dashed p-12 text-center text-xs">
              No titles match your filter criteria.
            </div>
          ) : (
            <TitleGrid items={filteredTitles} />
          )}
        </div>
      </div>
    </div>
  );
}
