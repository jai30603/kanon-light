import * as React from "react";
import Link from "next/link";
import { BarChart3, PlayCircle } from "lucide-react";
import { GeneratedCover } from "@/components/ui/generated-cover";
import {
  VERDICT_LEVELS_BEST_FIRST,
  VERDICT_CONFIG,
} from "@/lib/verdict-config";
import type { ProgressItem } from "@/features/discovery/queries";
import { cn } from "@/lib/utils";

export interface ProfileHighlightsProps {
  /** Verdict counts per tier 1..6, or null to hide the breakdown. */
  breakdown: Record<number, number> | null;
  rightNow: ProgressItem[] | null;
  /** Extra cards (level and aura when the economy is on). */
  extra?: React.ReactNode;
}

/** Profile row under the header: verdict breakdown, Right now, extras. */
export function ProfileHighlights({
  breakdown,
  rightNow,
  extra,
}: ProfileHighlightsProps) {
  const total = breakdown
    ? Object.values(breakdown).reduce((a, b) => a + b, 0)
    : 0;
  const showBreakdown = Boolean(breakdown) && total > 0;
  const showRightNow = Boolean(rightNow && rightNow.length > 0);
  if (!showBreakdown && !showRightNow && !extra) return null;
  const max = breakdown ? Math.max(1, ...Object.values(breakdown)) : 1;

  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-4 px-4 pt-4 sm:px-6 lg:grid-cols-2">
      {showBreakdown && breakdown && (
        <section
          aria-labelledby="verdict-breakdown-heading"
          className="glass space-y-3 rounded-[var(--radius-card)] border p-5"
        >
          <div className="flex items-center gap-2">
            <BarChart3 aria-hidden="true" className="text-accent-fg h-4 w-4" />
            <h2
              id="verdict-breakdown-heading"
              className="font-heading text-text text-sm font-bold"
            >
              Verdict breakdown
            </h2>
            <span className="text-muted ml-auto text-xs tabular-nums">
              {total} rated
            </span>
          </div>
          <ul className="space-y-2">
            {VERDICT_LEVELS_BEST_FIRST.map((level) => {
              const tier = VERDICT_CONFIG[level];
              const n = breakdown[level] ?? 0;
              const pct = total > 0 ? Math.round((n / total) * 100) : 0;
              return (
                <li key={level} className="flex items-center gap-3 text-xs">
                  <span
                    className={cn(
                      "w-24 shrink-0 font-semibold",
                      tier.textClass
                    )}
                  >
                    {tier.label}
                  </span>
                  <div className="bg-surface-2 h-2.5 flex-1 overflow-hidden rounded-full">
                    <div
                      className={cn("h-full rounded-full", tier.dotClass)}
                      style={{ width: `${(n / max) * 100}%` }}
                    />
                  </div>
                  <span className="text-text-secondary w-16 shrink-0 text-right tabular-nums">
                    {n} · {pct}%
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {showRightNow && rightNow && (
        <section
          aria-labelledby="right-now-heading"
          className="glass space-y-3 rounded-[var(--radius-card)] border p-5"
        >
          <div className="flex items-center gap-2">
            <PlayCircle aria-hidden="true" className="text-accent-fg h-4 w-4" />
            <h2
              id="right-now-heading"
              className="font-heading text-text text-sm font-bold"
            >
              Right now
            </h2>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {rightNow.map((item) => {
              const unit = item.title.type === "anime" ? "Ep" : "Ch";
              const pct =
                item.progress !== null && item.total
                  ? Math.min(
                      100,
                      Math.round((item.progress / item.total) * 100)
                    )
                  : null;
              return (
                <li key={item.title.id}>
                  <Link
                    href={`/title/${item.title.slug}`}
                    className="group focus-visible:ring-ring flex flex-col gap-1.5 rounded-xl focus:outline-none focus-visible:ring-2"
                  >
                    <GeneratedCover
                      id={item.title.id}
                      title={item.title.title}
                      type={item.title.type}
                      coverUrl={item.title.coverUrl}
                      size="responsive"
                      aspectRatio="poster"
                      showDetails={false}
                    />
                    {pct !== null && (
                      <div className="bg-surface-2 h-1 overflow-hidden rounded-full">
                        <div
                          className="bg-gradient-brand h-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                    <span className="text-text group-hover:text-accent-fg line-clamp-1 text-xs font-semibold">
                      {item.title.title}
                    </span>
                    {item.progress !== null && (
                      <span className="text-muted text-[11px] tabular-nums">
                        {unit} {item.progress}
                        {item.total ? ` / ${item.total}` : ""}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {extra}
    </div>
  );
}
