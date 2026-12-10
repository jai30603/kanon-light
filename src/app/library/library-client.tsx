"use client";

import { normalizeLibraryProgress } from "@/features/library/progress";
import { CollectionsHubNav } from "@/components/collections/collections-hub-nav";
import * as React from "react";
import Link from "next/link";
import type { UserLibraryItem } from "@/features/library/queries";
import {
  setLibraryStatusAction,
  removeFromLibraryAction,
} from "@/features/library/actions";
import { TypeBadge, VerdictBadge } from "@/components/ui/badge";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusSelect } from "@/components/ui/status-select";
import { useToast } from "@/components/ui/toast";
import { LibraryStatus } from "@/lib/types";
import {
  Plus,
  Minus,
  Trash2,
  BookOpen,
  LayoutGrid,
  Rows3,
  CalendarDays,
} from "lucide-react";
import { usePlatformFeatures } from "@/components/ui/covers-context";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { cn } from "@/lib/utils";
import { TitlePosterFrame } from "@/components/ui/title-card";
import { LibraryDiary } from "@/components/library/library-diary";

export type LibrarySort = "recent" | "title" | "progress";

/** Total episodes or chapters for a library item, if known. */
export function libraryTotal(item: UserLibraryItem): number | null {
  const total =
    item.title.type === "anime" ? item.title.episodes : item.title.chapters;
  return typeof total === "number" && total > 0 ? total : null;
}

/** 0..1 completion, or null when the total is unknown. */
export function libraryCompletion(item: UserLibraryItem): number | null {
  const total = libraryTotal(item);
  if (item.status === "completed") return 1;
  if (!total) return null;
  return Math.min(1, Math.max(0, (item.rawEntry.progress ?? 0) / total));
}

export function sortLibrary(
  list: UserLibraryItem[],
  sort: LibrarySort
): UserLibraryItem[] {
  const copy = [...list];
  if (sort === "title") {
    copy.sort((a, b) => a.title.title.localeCompare(b.title.title));
  } else if (sort === "progress") {
    copy.sort(
      (a, b) => (libraryCompletion(b) ?? -1) - (libraryCompletion(a) ?? -1)
    );
  } else {
    copy.sort(
      (a, b) =>
        new Date(b.rawEntry.updatedAt).getTime() -
        new Date(a.rawEntry.updatedAt).getTime()
    );
  }
  return copy;
}

function ProgressBar({ item }: { item: UserLibraryItem }) {
  const done = libraryCompletion(item);
  if (done === null) return null;
  const pct = Math.round(done * 100);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={`${item.title.title}: ${pct}% done`}
      className="bg-surface-2 h-1.5 w-full overflow-hidden rounded-full"
    >
      <div
        className="bg-gradient-brand h-full rounded-full"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

interface LibraryClientProps {
  initialEntries: UserLibraryItem[];
  username: string;
  /** Titles the user reviewed; used by the Diary view. */
  reviewedTitleIds?: string[];
}

export function LibraryClient({
  initialEntries,
  username,
  reviewedTitleIds = [],
}: LibraryClientProps) {
  const { toast } = useToast();
  const [entries, setEntries] =
    React.useState<UserLibraryItem[]>(initialEntries);
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [isPending, startTransition] = React.useTransition();
  const { profileV2: upgrades, diary: diaryOn } = usePlatformFeatures();
  const [view, setView] = React.useState<"cards" | "posters" | "diary">(
    "cards"
  );
  const [sort, setSort] = React.useState<LibrarySort>("recent");

  // Status mapping for filter tabs
  const filteredEntries = React.useMemo(() => {
    let list = entries;
    if (statusFilter === "watching") {
      list = entries.filter(
        (i) => i.status === "watching" || i.status === "reading"
      );
    } else if (statusFilter !== "all") {
      list = entries.filter((i) => i.status === statusFilter);
    }
    return upgrades ? sortLibrary(list, sort) : list;
  }, [entries, statusFilter, sort, upgrades]);
  const activeView =
    view === "diary"
      ? diaryOn
        ? "diary"
        : "cards"
      : upgrades
        ? view
        : "cards";
  const viewOptions = [
    { key: "cards", label: "Cards", icon: Rows3 },
    ...(upgrades
      ? [{ key: "posters", label: "Posters", icon: LayoutGrid } as const]
      : []),
    ...(diaryOn
      ? [{ key: "diary", label: "Diary", icon: CalendarDays } as const]
      : []),
  ] as const;

  const counts = React.useMemo(() => {
    return {
      all: entries.length,
      watching: entries.filter(
        (i) => i.status === "watching" || i.status === "reading"
      ).length,
      completed: entries.filter((i) => i.status === "completed").length,
      plan_to: entries.filter((i) => i.status === "plan_to").length,
      on_hold: entries.filter((i) => i.status === "on_hold").length,
      dropped: entries.filter((i) => i.status === "dropped").length,
    };
  }, [entries]);

  const handleStatusChange = (titleId: string, newStatus: LibraryStatus) => {
    const previousEntries = [...entries];
    // Optimistic update (the server applies the same progress rules)
    setEntries((prev) =>
      prev.map((e) =>
        e.title.id === titleId
          ? {
              ...e,
              status: newStatus,
              rawEntry: {
                ...e.rawEntry,
                progress: normalizeLibraryProgress({
                  status: newStatus,
                  progress: e.rawEntry.progress,
                  total: libraryTotal(e),
                }),
              },
              updatedAt: new Date().toISOString(),
            }
          : e
      )
    );

    startTransition(async () => {
      const current = entries.find((e) => e.title.id === titleId);
      const res = await setLibraryStatusAction({
        titleId,
        status: newStatus,
        progress: current?.rawEntry?.progress ?? undefined,
      });

      if (!res.success) {
        setEntries(previousEntries);
        toast({
          title: "Error updating status",
          description: res.error || "Failed to update library status.",
          type: "danger",
        });
      } else {
        toast({
          title: "Status updated",
          description: "Library entry updated successfully.",
          type: "success",
        });
      }
    });
  };

  const handleProgressChange = (titleId: string, delta: number) => {
    const target = entries.find((e) => e.title.id === titleId);
    if (!target) return;

    const total = libraryTotal(target);
    const currentProgress =
      normalizeLibraryProgress({
        status: target.status,
        progress: target.rawEntry.progress,
        total,
      }) ?? 0;
    const newProgress = Math.max(
      0,
      total ? Math.min(total, currentProgress + delta) : currentProgress + delta
    );
    if (newProgress === currentProgress) return;
    // Reaching the last episode or chapter completes the title.
    const newStatus: LibraryStatus =
      total && newProgress === total && delta > 0 ? "completed" : target.status;
    const previousEntries = [...entries];

    // Optimistic update
    setEntries((prev) =>
      prev.map((e) =>
        e.title.id === titleId
          ? {
              ...e,
              status: newStatus,
              progress: `${newProgress} ${e.title.type === "anime" ? "eps" : "ch"}`,
              rawEntry: { ...e.rawEntry, progress: newProgress },
              updatedAt: new Date().toISOString(),
            }
          : e
      )
    );

    startTransition(async () => {
      const res = await setLibraryStatusAction({
        titleId,
        status: newStatus,
        progress: newProgress,
      });

      if (res.success && newStatus !== target.status) {
        toast({
          title: "Marked as completed",
          description: `You finished ${target.title.title}.`,
          type: "success",
        });
      }
      if (!res.success) {
        setEntries(previousEntries);
        toast({
          title: "Error updating progress",
          description: res.error || "Failed to update progress count.",
          type: "danger",
        });
      }
    });
  };

  const handleRemove = (titleId: string) => {
    const previousEntries = [...entries];
    setEntries((prev) => prev.filter((e) => e.title.id !== titleId));

    startTransition(async () => {
      const res = await removeFromLibraryAction(titleId);
      if (!res.success) {
        setEntries(previousEntries);
        toast({
          title: "Error removing title",
          description: res.error || "Failed to remove from library.",
          type: "danger",
        });
      } else {
        toast({
          title: "Removed from library",
          description: "Title removed from your library.",
          type: "info",
        });
      }
    });
  };

  return (
    <div className="animate-fade-up w-full flex-1 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <CollectionsHubNav username={username} />
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-heading text-text text-2xl font-black sm:text-3xl">
              My Library
            </h1>
            <p className="text-text-secondary text-xs sm:text-sm">
              Track anime, manga, manhwa, and novel progress, statuses, and
              personal verdicts.
            </p>
          </div>

          <SegmentedControl
            options={[
              { value: "all", label: "All", count: counts.all },
              {
                value: "watching",
                label: "In Progress",
                count: counts.watching,
              },
              {
                value: "completed",
                label: "Completed",
                count: counts.completed,
              },
              { value: "plan_to", label: "Plan to", count: counts.plan_to },
              { value: "on_hold", label: "On Hold", count: counts.on_hold },
              { value: "dropped", label: "Dropped", count: counts.dropped },
            ]}
            value={statusFilter}
            onChange={setStatusFilter}
          />
        </div>

        {(upgrades || diaryOn) && entries.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {upgrades && activeView !== "diary" ? (
              <label className="text-text-secondary flex items-center gap-2 text-xs font-semibold">
                Sort
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as LibrarySort)}
                  className="border-border bg-surface-2 text-text focus-visible:ring-ring min-h-10 rounded-full border px-3 text-base focus:outline-none focus-visible:ring-2 sm:text-xs"
                >
                  <option value="recent">Recently updated</option>
                  <option value="title">Title A–Z</option>
                  <option value="progress">Most progress</option>
                </select>
              </label>
            ) : (
              <span />
            )}
            <div
              role="group"
              aria-label="Library view"
              className="glass flex gap-1 rounded-full border p-1"
            >
              {viewOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={activeView === opt.key}
                  onClick={() => setView(opt.key)}
                  className={cn(
                    "focus-visible:ring-ring inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2",
                    activeView === opt.key
                      ? "bg-primary text-primary-foreground"
                      : "text-text-secondary hover:text-text"
                  )}
                >
                  <opt.icon aria-hidden="true" className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Library Grid */}
        {filteredEntries.length === 0 ? (
          <div className="glass text-muted rounded-[var(--radius-card)] border border-dashed p-12 text-center text-xs shadow-[inset_0_1px_0_var(--glass-highlight)]">
            {entries.length === 0 ? (
              <div className="space-y-3">
                <BookOpen className="text-muted mx-auto h-8 w-8 opacity-60" />
                <p>
                  Your library is empty. Start exploring catalog titles and add
                  them to your tracking list!
                </p>
                <Link
                  href="/browse"
                  className="bg-primary hover:bg-primary-hover text-primary-foreground inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold shadow-xs"
                >
                  Browse Catalog
                </Link>
              </div>
            ) : (
              <p>No items in this section of your library.</p>
            )}
          </div>
        ) : activeView === "diary" ? (
          <LibraryDiary
            entries={filteredEntries}
            reviewedTitleIds={reviewedTitleIds}
          />
        ) : activeView === "posters" ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {filteredEntries.map((item) => {
              const total = libraryTotal(item);
              const unit = item.title.type === "anime" ? "Ep" : "Ch";
              return (
                <li key={item.title.id} className="space-y-2">
                  <Link
                    href={`/title/${item.title.slug}`}
                    className="group focus-visible:ring-ring block space-y-2 rounded-[var(--radius-poster)] focus:outline-none focus-visible:ring-2"
                  >
                    <div className="relative">
                      <GeneratedCover
                        id={item.title.id}
                        title={item.title.title}
                        type={item.title.type}
                        year={item.title.year}
                        coverUrl={item.title.coverImageUrl}
                        size="responsive"
                        showTypeBadge
                      />
                      {item.userVerdict && (
                        <VerdictBadge
                          verdict={item.userVerdict}
                          short
                          size="sm"
                          className="absolute right-2 bottom-2"
                        />
                      )}
                    </div>
                    <ProgressBar item={item} />
                    <p className="text-text group-hover:text-accent-fg line-clamp-2 text-sm font-semibold transition-colors">
                      {item.title.title}
                    </p>
                  </Link>
                  <p className="text-muted text-xs tabular-nums">
                    {unit}{" "}
                    {normalizeLibraryProgress({
                      status: item.status,
                      progress: item.rawEntry.progress,
                      total,
                    }) ?? 0}
                    {total ? ` / ${total}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredEntries.map((item) => {
              const isAnime = item.title.type === "anime";
              const cardTotal = libraryTotal(item);
              const currentProgress =
                normalizeLibraryProgress({
                  status: item.status,
                  progress: item.rawEntry.progress,
                  total: cardTotal,
                }) ?? 0;

              return (
                <div
                  key={item.title.id}
                  className="glass hover:border-border/80 group flex flex-col justify-between space-y-3.5 rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)] transition-all"
                >
                  <div className="flex items-start gap-3">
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
                      href={`/title/${item.title.slug}`}
                      className="h-24 w-16 shrink-0 rounded-xl shadow-sm"
                    />

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <TypeBadge type={item.title.type} size="sm" />
                        {item.userVerdict && (
                          <VerdictBadge
                            verdict={item.userVerdict}
                            short
                            className="px-2 py-0 text-[10px]"
                          />
                        )}
                      </div>

                      <Link
                        href={`/title/${item.title.slug}`}
                        className="text-text group-hover:text-accent-fg block truncate text-xs font-semibold transition-colors"
                        title={item.title.title}
                      >
                        {item.title.title}
                      </Link>

                      {/* Quick progress counter */}
                      <div className="bg-surface-2 border-border flex items-center justify-between rounded-xl border px-2 py-1">
                        <span className="text-muted font-mono text-[11px]">
                          {isAnime ? "Episodes" : "Chapters"}:{" "}
                          <span className="text-text font-bold">
                            {currentProgress}
                          </span>
                          {cardTotal ? ` / ${cardTotal}` : ""}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isPending || currentProgress <= 0}
                            onClick={() =>
                              handleProgressChange(item.title.id, -1)
                            }
                            className="bg-surface text-muted hover:text-text border-border rounded-md border p-0.5 transition-colors disabled:opacity-30"
                            aria-label="Decrease progress"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              isPending ||
                              (cardTotal !== null &&
                                currentProgress >= cardTotal)
                            }
                            onClick={() =>
                              handleProgressChange(item.title.id, 1)
                            }
                            className="bg-surface text-muted hover:text-text border-border rounded-md border p-0.5 transition-colors disabled:opacity-30"
                            aria-label="Increase progress"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {upgrades && <ProgressBar item={item} />}

                  {/* Status dropdown & delete action */}
                  <div className="border-border/40 text-muted flex items-center justify-between gap-2 border-t pt-2.5">
                    <StatusSelect
                      mediaType={item.title.type}
                      status={item.status}
                      onChange={(status) =>
                        handleStatusChange(item.title.id, status)
                      }
                      className="w-auto flex-1 text-xs"
                    />

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleRemove(item.title.id)}
                      className="text-muted hover:text-danger rounded-md p-1.5 transition-colors"
                      title="Remove from library"
                      aria-label="Remove from library"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
