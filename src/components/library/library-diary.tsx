"use client";

import * as React from "react";
import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { TitlePosterFrame } from "@/components/ui/title-card";
import { VerdictBadge } from "@/components/ui/badge";
import { groupDiaryByMonth } from "@/features/library/diary";
import type { LibraryEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<string, string> = {
  watching: "Watching",
  reading: "Reading",
  completed: "Completed",
  plan_to: "Plan to",
  on_hold: "On hold",
  dropped: "Dropped",
};

const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export interface LibraryDiaryProps {
  entries: LibraryEntry[];
  reviewedTitleIds: string[];
}

/** Library entries grouped by the month they were last updated. */
export function LibraryDiary({ entries, reviewedTitleIds }: LibraryDiaryProps) {
  const [onlyUnreviewed, setOnlyUnreviewed] = React.useState(false);
  const reviewed = React.useMemo(
    () => new Set(reviewedTitleIds),
    [reviewedTitleIds]
  );
  const months = groupDiaryByMonth(entries, {
    reviewedTitleIds,
    onlyUnreviewed,
  });

  return (
    <section aria-label="Diary" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted text-xs">
          Grouped by the month you last updated each title.
        </p>
        <button
          type="button"
          aria-pressed={onlyUnreviewed}
          onClick={() => setOnlyUnreviewed((v) => !v)}
          className={cn(
            "focus-visible:ring-ring inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2",
            onlyUnreviewed
              ? "border-primary bg-accent-soft text-accent-fg"
              : "border-border-strong text-text-secondary hover:text-text"
          )}
        >
          <NotebookPen aria-hidden="true" className="h-3.5 w-3.5" />
          Not reviewed yet
        </button>
      </div>

      {months.length === 0 ? (
        <p className="glass text-muted rounded-[var(--radius-card)] border border-dashed p-10 text-center text-xs">
          {onlyUnreviewed
            ? "You've reviewed every title here."
            : "Nothing in your diary yet."}
        </p>
      ) : (
        months.map((month) => (
          <div key={month.key} className="space-y-2">
            <h3 className="font-heading text-text text-sm font-bold">
              {month.label}
              <span className="text-muted ml-2 text-xs font-normal tabular-nums">
                {month.entries.length}
              </span>
            </h3>
            <ul className="glass divide-border/60 divide-y rounded-[var(--radius-card)] border">
              {month.entries.map((item) => (
                <li
                  key={item.title.id}
                  className="flex items-center gap-3 px-3.5 py-2.5"
                >
                  <span className="text-muted w-12 shrink-0 text-xs tabular-nums">
                    {DAY.format(new Date(item.updatedAt))}
                  </span>
                  <TitlePosterFrame
                    id={item.title.id}
                    title={item.title.title}
                    type={item.title.type}
                    year={item.title.year}
                    coverUrl={item.title.coverImageUrl}
                    size="xs"
                    aspectRatio="poster"
                    showTypeBadge={false}
                    showDetails={false}
                    showRating={false}
                    className="h-12 w-9 shrink-0 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/title/${item.title.slug}`}
                      className="text-text hover:text-accent-fg focus-visible:ring-ring block truncate rounded text-sm font-semibold focus:outline-none focus-visible:ring-2"
                    >
                      {item.title.title}
                    </Link>
                    <p className="text-muted text-xs">
                      {STATUS_LABEL[item.status] ?? item.status}
                      {!reviewed.has(item.title.id) && " · Not reviewed"}
                    </p>
                  </div>
                  {item.userVerdict && (
                    <VerdictBadge verdict={item.userVerdict} short size="sm" />
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
