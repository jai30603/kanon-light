"use client";

import * as React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RatingBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { FireButton } from "@/components/interest/fire-button";
import { PosterGrid } from "@/components/platform/poster-rail";
import type { InterestState } from "@/features/interest/queries";
import type { SeasonTitle } from "@/features/season/queries";
import {
  FORMAT_LABELS,
  filterShows,
  formatKeyOf,
  genresOf,
  type FormatKey,
  type ShowFilters,
  type SortKey,
} from "@/features/season/week";
import { ListButton, useAddedToList } from "./list-button";
import { cn } from "@/lib/utils";

const PAGE = 36;
/** Radix Select can't hold an empty value. */
const ANY_GENRE = "any";
const NO_FILTERS: ShowFilters = {
  query: "",
  format: "all",
  genre: "",
  sort: "popular",
};

/** Every show of one season with search, format, genre and sort controls. */
export function SeasonBrowser({
  shows,
  interest,
}: {
  shows: SeasonTitle[];
  /** Fire counts per title id; null while the interestFire switch is off. */
  interest: Record<string, InterestState> | null;
}) {
  const [filters, setFilters] = React.useState<ShowFilters>(NO_FILTERS);
  const [limit, setLimit] = React.useState(PAGE);
  const { added, markAdded } = useAddedToList();

  const update = (patch: Partial<ShowFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setLimit(PAGE);
  };

  const formats = (Object.keys(FORMAT_LABELS) as FormatKey[])
    .map((key) => ({
      key,
      count:
        key === "all"
          ? shows.length
          : shows.filter((s) => formatKeyOf(s.title.format) === key).length,
    }))
    .filter((f) => f.count > 0);
  const found = filterShows(shows, filters);
  const hasScores = shows.some((s) => s.score !== null);
  const sorts: { value: SortKey; label: string }[] = [
    { value: "popular", label: "Most popular" },
    ...(hasScores ? [{ value: "score" as const, label: "Best rated" }] : []),
    { value: "name", label: "A to Z" },
  ];

  return (
    <section aria-label="Shows" className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="text-muted pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
            />
            <Input
              type="search"
              value={filters.query}
              onChange={(e) => update({ query: e.target.value })}
              placeholder="Find a show"
              aria-label="Find a show in this season"
              className="h-11 pl-10"
            />
          </div>
          <div className="flex gap-3">
            <Select
              aria-label="Genre"
              value={filters.genre || ANY_GENRE}
              onValueChange={(v) => update({ genre: v === ANY_GENRE ? "" : v })}
              options={[
                { value: ANY_GENRE, label: "All genres" },
                ...genresOf(shows).map((g) => ({ value: g, label: g })),
              ]}
              className="min-h-11 flex-1 whitespace-nowrap sm:w-44"
            />
            <Select
              aria-label="Sort by"
              value={filters.sort}
              onValueChange={(v) => update({ sort: v as SortKey })}
              options={sorts}
              className="min-h-11 flex-1 whitespace-nowrap sm:w-44"
            />
          </div>
        </div>
        <div
          role="group"
          aria-label="Format"
          className="-mx-4 flex scrollbar-none gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0"
        >
          {formats.map((f) => {
            const active = filters.format === f.key;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => update({ format: f.key })}
                className={cn(
                  "focus-visible:ring-ring inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2",
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border-strong text-text-secondary hover:border-border-hover hover:text-text"
                )}
              >
                {FORMAT_LABELS[f.key]}
                <span className="text-xs font-medium tabular-nums">
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {found.length} {found.length === 1 ? "show" : "shows"}
      </p>

      {found.length === 0 ? (
        <div className="border-border space-y-4 rounded-[var(--radius-card)] border border-dashed p-10 text-center">
          <p className="text-text-secondary text-sm">
            No shows match these filters.
          </p>
          <Button
            variant="secondary"
            className="min-h-11"
            onClick={() => update(NO_FILTERS)}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <PosterGrid>
          {found.slice(0, limit).map((s) => (
            <ShowTile
              key={s.title.id}
              show={s}
              status={
                s.viewerStatus ?? (added.has(s.title.id) ? "plan_to" : null)
              }
              interest={interest}
              onAdded={markAdded}
            />
          ))}
        </PosterGrid>
      )}

      {found.length > limit && (
        <div className="flex justify-center pt-2">
          <Button
            variant="secondary"
            className="min-h-11 px-6"
            onClick={() => setLimit((n) => n + PAGE)}
          >
            Show more ({found.length - limit} left)
          </Button>
        </div>
      )}
    </section>
  );
}

function ShowTile({
  show,
  status,
  interest,
  onAdded,
}: {
  show: SeasonTitle;
  status: string | null;
  interest: Record<string, InterestState> | null;
  onAdded: (id: string) => void;
}) {
  const { title } = show;
  const meta = [
    title.format,
    show.episodes && title.format?.toLowerCase() !== "movie"
      ? `${show.episodes} ${show.episodes === 1 ? "episode" : "episodes"}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="group relative min-w-0">
      <div className="relative">
        <GeneratedCover
          id={title.id}
          title={title.title}
          type={title.type}
          coverUrl={title.coverUrl}
          size="responsive"
          showTypeBadge={false}
          showDetails={false}
          className="group-hover:border-border-hover rounded-[var(--radius-poster)]"
        />
        <RatingBadge
          score={show.score}
          className="absolute bottom-2 left-2 z-20"
        />
        {interest && show.airingStatus === "upcoming" && (
          <FireButton
            titleId={title.id}
            titleName={title.title}
            initialTotal={interest[title.id]?.total ?? 0}
            initialMine={interest[title.id]?.mine ?? false}
            className="absolute top-2 left-2 z-30 min-h-11"
          />
        )}
        <ListButton
          titleId={title.id}
          titleName={title.title}
          status={status}
          onAdded={onAdded}
          compact
          className="absolute right-2 bottom-2 z-30"
        />
      </div>
      <Link
        href={`/title/${title.slug}`}
        className="text-text group-hover:text-accent-fg focus-visible:after:ring-ring mt-2 line-clamp-2 text-sm leading-snug font-semibold transition-colors after:absolute after:inset-0 after:z-20 after:rounded-[var(--radius-poster)] focus:outline-none focus-visible:after:ring-2"
      >
        {title.title}
      </Link>
      {meta && <p className="text-muted mt-0.5 truncate text-xs">{meta}</p>}
      {show.genres.length > 0 && (
        <p className="text-text-secondary mt-0.5 truncate text-xs">
          {show.genres.slice(0, 2).join(", ")}
        </p>
      )}
    </div>
  );
}
