"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Title } from "@/lib/types";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { TitleStatusLabel } from "@/components/ui/title-card";
import { cn } from "@/lib/utils";

export interface HomeShelfTab {
  value: string;
  label: string;
  items: Title[];
  /** "View all" target for this tab. */
  href: string;
  /** Optional accent line per title id, e.g. "4 interested". */
  captions?: Record<string, string>;
}

export interface HomeShelfProps {
  id: string;
  /** Rendered icon element, e.g. <TrendingUp />. */
  icon: React.ReactNode;
  heading: string;
  description?: string;
  tabs: HomeShelfTab[];
  /** Show #1, #2... chips on the posters. */
  ranked?: boolean;
  emptyText?: string;
}

/** Section header, optional type tabs and a scrollable row of posters. */
export function HomeShelf({
  id,
  icon,
  heading,
  description,
  tabs,
  ranked = false,
  emptyText = "Nothing here yet. New titles are still being imported.",
}: HomeShelfProps) {
  const [active, setActive] = React.useState(tabs[0]?.value ?? "");
  const tab = tabs.find((t) => t.value === active) ?? tabs[0];
  if (!tab) return null;
  const headingId = `${id}-heading`;

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="font-heading text-text flex items-center gap-2 text-lg font-bold tracking-tight"
          >
            <span
              aria-hidden="true"
              className="text-accent-fg [&>svg]:h-5 [&>svg]:w-5"
            >
              {icon}
            </span>
            {heading}
          </h2>
          {description && (
            <p className="text-muted mt-0.5 text-xs">{description}</p>
          )}
        </div>
        <Link
          href={tab.href}
          className="text-text-secondary hover:text-accent-fg inline-flex min-h-11 items-center gap-1 text-xs font-semibold transition-colors sm:min-h-0"
        >
          View all
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>

      {tabs.length > 1 && (
        <div
          role="tablist"
          aria-label={`${heading} by type`}
          className="flex scrollbar-none gap-1.5 overflow-x-auto overflow-y-hidden pb-1"
        >
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              id={`${id}-tab-${t.value}`}
              aria-selected={t.value === tab.value}
              aria-controls={`${id}-panel`}
              onClick={() => setActive(t.value)}
              className={cn(
                "focus-visible:ring-ring min-h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2",
                t.value === tab.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border-strong text-text-soft hover:border-border-hover"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div
        id={`${id}-panel`}
        role={tabs.length > 1 ? "tabpanel" : undefined}
        aria-labelledby={tabs.length > 1 ? `${id}-tab-${tab.value}` : undefined}
      >
        {tab.items.length === 0 ? (
          <p className="border-border text-muted rounded-[var(--radius-row)] border border-dashed px-4 py-8 text-center text-xs">
            {emptyText}
          </p>
        ) : (
          <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pt-1 pb-2">
            {tab.items.map((title, i) => (
              <li
                key={title.id}
                className="w-[7.5rem] shrink-0 snap-start sm:w-32"
              >
                <ShelfPoster
                  title={title}
                  rank={ranked ? i + 1 : undefined}
                  caption={tab.captions?.[title.id]}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function ShelfPoster({
  title,
  rank,
  caption,
}: {
  title: Title;
  rank?: number;
  caption?: string;
}) {
  const meta = [title.format?.replace(/\s*\(.*\)$/, ""), title.year]
    .filter(Boolean)
    .join(" · ");
  return (
    <Link
      href={`/title/${title.slug}`}
      className="group focus-visible:ring-ring block rounded-[var(--radius-poster)] focus:outline-none focus-visible:ring-2"
    >
      <div className="relative">
        <GeneratedCover
          id={title.id}
          title={title.title}
          type={title.type}
          year={title.year}
          coverUrl={title.coverImageUrl}
          aspectRatio="poster"
          showTypeBadge={rank === undefined}
          showDetails={false}
          className="group-hover:border-border-hover rounded-[var(--radius-poster)] transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
        />
        {rank !== undefined && (
          <span className="bg-primary text-primary-foreground absolute top-2 left-2 z-20 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-black tabular-nums shadow-sm">
            #{rank}
          </span>
        )}
      </div>
      <p className="text-text group-hover:text-accent-fg mt-2 line-clamp-2 min-h-[2lh] text-xs leading-snug font-semibold transition-colors">
        {title.title}
      </p>
      <p className="text-muted mt-0.5 truncate text-[11px]">{meta}</p>
      {caption && (
        <p className="text-accent-fg mt-0.5 truncate text-[11px] font-semibold">
          {caption}
        </p>
      )}
      <div className="mt-0.5 min-h-[1lh] text-[11px]">
        <TitleStatusLabel status={title.status} type={title.type} />
      </div>
    </Link>
  );
}
