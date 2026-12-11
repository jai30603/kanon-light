import * as React from "react";
import Link from "next/link";
import {
  ChevronRight,
  FolderHeart,
  Play,
  Share2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { BreadcrumbItem, HeroMeta } from "./hero-facts";

export function TitleBreadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-13 text-text-soft">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li
              key={`${index}-${item.label}`}
              className="flex min-w-0 items-center gap-1"
            >
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="hover:text-text focus-visible:ring-ring rounded-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-text truncate">
                  {item.label}
                </span>
              )}
              {!isLast && (
                <ChevronRight
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function HeroMetaLine({
  meta,
  links = {},
}: {
  meta: HeroMeta;
  /** Item text -> page it opens (e.g. a studio name -> its studio page). */
  links?: Record<string, string>;
}) {
  if (meta.items.length === 0 && !meta.status) return null;
  return (
    <p className="text-text-soft flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {meta.items.map((item, i) => (
        <React.Fragment key={`${i}-${item}`}>
          {i > 0 && (
            <span aria-hidden="true" className="text-muted">
              •
            </span>
          )}
          {links[item] ? (
            <Link
              href={links[item]}
              className="text-accent-fg focus-visible:ring-ring rounded-sm hover:underline focus:outline-none focus-visible:ring-2"
            >
              {item}
            </Link>
          ) : (
            <span>{item}</span>
          )}
        </React.Fragment>
      ))}
      {meta.status && (
        <>
          {meta.items.length > 0 && (
            <span aria-hidden="true" className="text-muted">
              •
            </span>
          )}
          <span
            data-status
            className={cn(
              "inline-flex items-center gap-1.5 font-medium",
              meta.isReleased ? "text-accent-fg" : "text-[var(--warning)]"
            )}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-current"
            />
            {meta.status}
          </span>
        </>
      )}
    </p>
  );
}

const PILL = "min-h-11 gap-1.5 rounded-full px-5 font-semibold";
const ICON_PILL = "min-h-11 min-w-11 rounded-full px-0";

export interface HeroActionPillsProps {
  hasTrailer: boolean;
  onWatchTrailer: () => void;
  onAddToCollection: () => void;
  onShare: () => void;
  /** Rendered first (library status). */
  leading?: React.ReactNode;
  /** Rendered after Watch trailer (favourite toggle). */
  favorite?: React.ReactNode;
  /** Where "Rate it" jumps to (the verdict panel); hidden when absent. */
  rateHref?: string;
}

/**
 * Hero action row: library status, Rate it, Watch trailer (only with a
 * trailer), favourite, then icon buttons for Add to collection and Share.
 */
export function HeroActionPills({
  hasTrailer,
  onWatchTrailer,
  onAddToCollection,
  onShare,
  leading,
  favorite,
  rateHref,
}: HeroActionPillsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {leading}
      {rateHref && (
        <a
          href={rateHref}
          className="border-border-strong bg-surface/60 text-text hover:bg-surface-2 focus-visible:ring-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border px-5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2"
        >
          <Sparkles aria-hidden="true" className="text-accent-fg h-4 w-4" />
          Rate it
        </a>
      )}
      {hasTrailer && (
        <Button
          type="button"
          variant="outline"
          onClick={onWatchTrailer}
          className={PILL}
        >
          <Play aria-hidden="true" className="h-4 w-4 fill-current" />
          <span>Watch trailer</span>
        </Button>
      )}
      {favorite}
      <Button
        type="button"
        variant="outline"
        onClick={onAddToCollection}
        title="Add to collection"
        className={ICON_PILL}
      >
        <FolderHeart aria-hidden="true" className="h-4 w-4" />
        <span className="sr-only">Add to collection</span>
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={onShare}
        title="Share"
        className={ICON_PILL}
      >
        <Share2 aria-hidden="true" className="h-4 w-4" />
        <span className="sr-only">Share</span>
      </Button>
    </div>
  );
}
