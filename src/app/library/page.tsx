"use client";

import * as React from "react";
import Link from "next/link";
import { MOCK_CURRENT_USER } from "@/lib/mock/data";
import { TypeBadge } from "@/components/ui/badge";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { VERDICT_CONFIG } from "@/lib/verdict-config";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export default function LibraryPage() {
  const [statusFilter, setStatusFilter] = React.useState<string>("all");

  const libraryItems = MOCK_CURRENT_USER.libraryItems;

  const filteredItems = React.useMemo(() => {
    if (statusFilter === "all") return libraryItems;
    return libraryItems.filter((i) => i.status === statusFilter);
  }, [libraryItems, statusFilter]);

  const counts = {
    all: libraryItems.length,
    watching: libraryItems.filter(
      (i) => i.status === "watching" || i.status === "reading"
    ).length,
    completed: libraryItems.filter((i) => i.status === "completed").length,
    plan_to: libraryItems.filter((i) => i.status === "plan_to").length,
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
              Track anime, manga, and manhwa progress and verdicts.
            </p>
          </div>

          <SegmentedControl
            options={[
              { value: "all", label: "All", count: counts.all },
              {
                value: "completed",
                label: "Completed",
                count: counts.completed,
              },
              {
                value: "reading",
                label: "In Progress",
                count: counts.watching,
              },
              { value: "plan_to", label: "Plan to", count: counts.plan_to },
            ]}
            value={statusFilter}
            onChange={setStatusFilter}
          />
        </div>

        {/* Library Grid */}
        {filteredItems.length === 0 ? (
          <div className="border-border bg-surface text-muted rounded-[var(--radius-card)] border border-dashed p-12 text-center text-xs">
            No items in this section of your library.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredItems.map((item) => (
              <div
                key={item.title.id}
                className="border-border bg-surface hover:border-primary/40 group flex flex-col justify-between space-y-3 rounded-[var(--radius-card)] border p-4 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <Link
                    href={`/title/${item.title.slug}`}
                    className="shrink-0 focus:outline-none"
                  >
                    <div
                      className={cn(
                        "border-border text-muted flex h-20 w-14 items-center justify-center rounded-[var(--radius-button)] border bg-gradient-to-br text-[10px]",
                        item.title.coverGradient
                      )}
                    >
                      <Sparkles className="text-text-secondary group-hover:text-primary h-4 w-4 opacity-60 transition-colors" />
                    </div>
                  </Link>

                  <div className="min-w-0 flex-1 space-y-1">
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
                    >
                      {item.title.title}
                    </Link>

                    <p className="text-muted font-mono text-[11px]">
                      {item.progress}
                    </p>
                  </div>
                </div>

                <div className="border-border/40 text-muted flex items-center justify-between border-t pt-2 font-mono text-[10px]">
                  <span className="text-text-secondary capitalize">
                    {item.status.replace("_", " ")}
                  </span>
                  <span>Updated {item.updatedAt}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
