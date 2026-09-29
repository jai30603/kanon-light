"use client";

import * as React from "react";
import Link from "next/link";
import type { UserLibraryItem } from "@/features/library/queries";
import {
  setLibraryStatusAction,
  removeFromLibraryAction,
} from "@/features/library/actions";
import { TypeBadge } from "@/components/ui/badge";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusSelect } from "@/components/ui/status-select";
import { VERDICT_CONFIG } from "@/lib/verdict-config";
import { useToast } from "@/components/ui/toast";
import { LibraryStatus } from "@/lib/types";
import { Plus, Minus, Trash2, BookOpen, Film } from "lucide-react";
import { cn } from "@/lib/utils";

interface LibraryClientProps {
  initialEntries: UserLibraryItem[];
  username: string;
}

export function LibraryClient({ initialEntries }: LibraryClientProps) {
  const { toast } = useToast();
  const [entries, setEntries] =
    React.useState<UserLibraryItem[]>(initialEntries);
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [isPending, startTransition] = React.useTransition();

  // Status mapping for filter tabs
  const filteredEntries = React.useMemo(() => {
    if (statusFilter === "all") return entries;
    if (statusFilter === "watching") {
      return entries.filter(
        (i) => i.status === "watching" || i.status === "reading"
      );
    }
    return entries.filter((i) => i.status === statusFilter);
  }, [entries, statusFilter]);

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
    // Optimistic update
    setEntries((prev) =>
      prev.map((e) =>
        e.title.id === titleId
          ? {
              ...e,
              status: newStatus,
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

    const currentProgress = target.rawEntry.progress ?? 0;
    const newProgress = Math.max(0, currentProgress + delta);
    const previousEntries = [...entries];

    // Optimistic update
    setEntries((prev) =>
      prev.map((e) =>
        e.title.id === titleId
          ? {
              ...e,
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
        status: target.status,
        progress: newProgress,
      });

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
    <div className="bg-background w-full flex-1 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-heading text-text text-2xl font-black sm:text-3xl">
              My Library
            </h1>
            <p className="text-text-secondary text-xs sm:text-sm">
              Track anime, manga, and manhwa progress, statuses, and personal
              verdicts.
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

        {/* Library Grid */}
        {filteredEntries.length === 0 ? (
          <div className="border-border bg-surface text-muted rounded-[var(--radius-card)] border border-dashed p-12 text-center text-xs">
            {entries.length === 0 ? (
              <div className="space-y-3">
                <BookOpen className="text-muted mx-auto h-8 w-8 opacity-60" />
                <p>
                  Your library is empty. Start exploring catalog titles and add
                  them to your tracking list!
                </p>
                <Link
                  href="/browse"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground inline-flex items-center gap-1.5 rounded-[var(--radius-button)] px-3 py-1.5 text-xs font-semibold"
                >
                  Browse Catalog
                </Link>
              </div>
            ) : (
              <p>No items in this section of your library.</p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredEntries.map((item) => {
              const currentProgress = item.rawEntry.progress ?? 0;
              const isAnime = item.title.type === "anime";

              return (
                <div
                  key={item.title.id}
                  className="border-border bg-surface hover:border-border/80 group flex flex-col justify-between space-y-3.5 rounded-[var(--radius-card)] border p-4 transition-all"
                >
                  <div className="flex items-start gap-3">
                    <Link
                      href={`/title/${item.title.slug}`}
                      className="shrink-0 focus:outline-none"
                    >
                      <div
                        className={cn(
                          "border-border text-muted flex h-24 w-16 items-center justify-center rounded-[var(--radius-button)] border bg-gradient-to-br text-[10px] shadow-sm",
                          item.title.coverGradient
                        )}
                      >
                        {isAnime ? (
                          <Film className="text-text-secondary group-hover:text-primary h-5 w-5 opacity-60 transition-colors" />
                        ) : (
                          <BookOpen className="text-text-secondary group-hover:text-primary h-5 w-5 opacity-60 transition-colors" />
                        )}
                      </div>
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <TypeBadge type={item.title.type} size="sm" />
                        {item.userVerdict && (
                          <span
                            className={cn(
                              "py-0.2 rounded-[var(--radius-button)] border px-1.5 font-mono text-[10px] font-semibold",
                              VERDICT_CONFIG[item.userVerdict].badgeClass
                            )}
                          >
                            {VERDICT_CONFIG[item.userVerdict].label}
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/title/${item.title.slug}`}
                        className="text-text group-hover:text-primary block truncate text-xs font-semibold transition-colors"
                        title={item.title.title}
                      >
                        {item.title.title}
                      </Link>

                      {/* Quick progress counter */}
                      <div className="bg-surface-2 border-border flex items-center justify-between rounded-[var(--radius-button)] border px-2 py-1">
                        <span className="text-muted font-mono text-[11px]">
                          {isAnime ? "Episodes" : "Chapters"}:{" "}
                          <span className="text-text font-bold">
                            {currentProgress}
                          </span>
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isPending || currentProgress <= 0}
                            onClick={() =>
                              handleProgressChange(item.title.id, -1)
                            }
                            className="bg-surface text-muted hover:text-text border-border rounded border p-0.5 transition-colors disabled:opacity-30"
                            aria-label="Decrease progress"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleProgressChange(item.title.id, 1)
                            }
                            className="bg-surface text-muted hover:text-text border-border rounded border p-0.5 transition-colors disabled:opacity-30"
                            aria-label="Increase progress"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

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
                      className="text-muted hover:text-danger rounded p-1.5 transition-colors"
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
