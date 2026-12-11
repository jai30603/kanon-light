import Link from "next/link";
import { GitBranch } from "lucide-react";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { groupByType } from "@/features/franchise/labels";
import type { FranchiseEntry } from "@/features/franchise/queries";
import { cn } from "@/lib/utils";

/**
 * Franchise lineage on a title page: every season, movie, special and
 * adaptation, grouped by media type and numbered in release order. The
 * title being viewed is marked "You're here".
 */
export function FranchiseSection({ entries }: { entries: FranchiseEntry[] }) {
  if (entries.length < 2) return null;
  const groups = groupByType(entries);
  return (
    <section
      aria-labelledby="franchise-heading"
      className="glass space-y-5 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]"
    >
      <div>
        <h2
          id="franchise-heading"
          className="font-heading text-text flex items-center gap-2 text-base font-bold"
        >
          <GitBranch aria-hidden="true" className="text-accent-fg h-4 w-4" />
          Franchise
        </h2>
        <p className="text-muted mt-1 text-xs">
          {entries.length} titles, in release order.
        </p>
      </div>

      {groups.map((g) => (
        <div key={g.type} className="space-y-2">
          <h3 className="text-text-secondary text-xs font-semibold tracking-wider uppercase">
            {g.heading}
            <span className="text-muted ml-1.5 font-normal tabular-nums">
              {g.items.length}
            </span>
          </h3>
          <ol className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
            {g.items.map((e, i) => {
              const format = e.title.format?.replace(/\s*\(.*\)$/, "");
              const meta = [format, e.title.year].filter(Boolean).join(" · ");
              return (
                <li key={e.title.id} className="w-28 shrink-0 snap-start">
                  <Link
                    href={`/title/${e.title.slug}`}
                    aria-current={e.isCurrent ? "page" : undefined}
                    className="group focus-visible:ring-ring block rounded-[var(--radius-poster)] focus:outline-none focus-visible:ring-2"
                  >
                    <div className="relative">
                      <GeneratedCover
                        id={e.title.id}
                        title={e.title.title}
                        type={e.title.type}
                        year={e.title.year}
                        coverUrl={e.title.coverImageUrl}
                        size="sm"
                        aspectRatio="poster"
                        showTypeBadge={false}
                        showDetails={false}
                        className={cn(
                          "rounded-[var(--radius-poster)]",
                          e.isCurrent
                            ? "ring-primary ring-2"
                            : "group-hover:border-border-hover"
                        )}
                      />
                      <span className="bg-background/85 text-text absolute top-1.5 left-1.5 z-20 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-black tabular-nums backdrop-blur">
                        {i + 1}
                      </span>
                    </div>
                    <p className="text-text group-hover:text-accent-fg mt-1.5 line-clamp-2 text-xs leading-snug font-semibold transition-colors">
                      {e.title.title}
                    </p>
                    {meta && (
                      <p className="text-muted mt-0.5 truncate text-[11px]">
                        {meta}
                      </p>
                    )}
                    {(e.isCurrent || e.relation) && (
                      <p
                        className={cn(
                          "mt-0.5 truncate text-[11px] font-semibold",
                          e.isCurrent ? "text-accent-fg" : "text-text-soft"
                        )}
                      >
                        {e.isCurrent ? "You're here" : e.relation}
                      </p>
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </section>
  );
}
