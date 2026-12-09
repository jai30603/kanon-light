import * as React from "react";
import Link from "next/link";
import { ChevronRight, FolderHeart, Play, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BreadcrumbItem, HeroFact } from "./hero-facts";

export function TitleBreadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-13 text-text-soft">
      <ol className="flex flex-wrap items-center justify-center gap-1 md:justify-start">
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

export function HeroFactTiles({ facts }: { facts: HeroFact[] }) {
  if (facts.length === 0) return null;
  return (
    <dl className="flex flex-wrap justify-center gap-2.5 md:justify-start">
      {facts.map((fact) => (
        <div
          key={fact.label}
          data-fact={fact.label}
          className="rounded-row border-border bg-surface-2 flex min-w-[110px] flex-col gap-0.5 border px-4 py-2.5 text-left"
        >
          <dt className="text-text-secondary text-[11px] font-semibold tracking-[0.1em] uppercase">
            {fact.label}
          </dt>
          <dd className="text-15 text-text font-semibold">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const PILL = "min-h-11 gap-1.5 px-5 font-semibold";

export interface HeroActionPillsProps {
  hasTrailer: boolean;
  onWatchTrailer: () => void;
  onAddToCollection: () => void;
  onShare: () => void;
  /** Rendered first (library status). */
  leading?: React.ReactNode;
  /** Rendered between Add to collection and Share (favourite toggle). */
  favorite?: React.ReactNode;
}

/** Hero action row: Watch trailer (only with a trailer), Add to collection, Share. */
export function HeroActionPills({
  hasTrailer,
  onWatchTrailer,
  onAddToCollection,
  onShare,
  leading,
  favorite,
}: HeroActionPillsProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5 md:justify-start">
      {leading}
      {hasTrailer && (
        <Button
          type="button"
          variant="default"
          onClick={onWatchTrailer}
          className={PILL}
        >
          <Play aria-hidden="true" className="h-4 w-4 fill-current" />
          <span>Watch trailer</span>
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        onClick={onAddToCollection}
        className={PILL}
      >
        <FolderHeart aria-hidden="true" className="h-4 w-4" />
        <span>Add to collection</span>
      </Button>
      {favorite}
      <Button
        type="button"
        variant="outline"
        onClick={onShare}
        className={PILL}
      >
        <Share2 aria-hidden="true" className="h-4 w-4" />
        <span>Share</span>
      </Button>
    </div>
  );
}
