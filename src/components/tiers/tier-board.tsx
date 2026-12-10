import * as React from "react";
import Link from "next/link";
import type { TierDef } from "@/db/schema/platform";
import type { TitleLite } from "@/features/platform/title-lite";
import { tierFill } from "@/features/tiers/rules";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { cn } from "@/lib/utils";

export interface TierBoardProps {
  tiers: TierDef[];
  items: Array<{ title: TitleLite; tierKey: string; position: number }>;
  className?: string;
}

/** Read-only tier list: one row per tier, posters in order. */
export function TierBoard({ tiers, items, className }: TierBoardProps) {
  return (
    <div
      className={cn(
        "border-border divide-border overflow-hidden rounded-[var(--radius-card)] border",
        className
      )}
    >
      {tiers.map((tier, i) => {
        const row = items
          .filter((it) => it.tierKey === tier.key)
          .sort((a, b) => a.position - b.position);
        return (
          <section
            key={tier.key}
            aria-label={`${tier.label} tier`}
            className="bg-surface flex min-h-[112px] border-b last:border-b-0"
          >
            <div
              className={cn(
                "font-heading flex w-16 shrink-0 items-center justify-center p-2 text-center text-lg font-black break-words sm:w-24 sm:text-2xl",
                tierFill(i)
              )}
            >
              {tier.label}
            </div>
            <ul className="flex flex-1 flex-wrap gap-2 p-2">
              {row.length === 0 && (
                <li className="text-muted self-center px-2 text-xs">Empty</li>
              )}
              {row.map((it) => (
                <li key={it.title.id} className="w-16 sm:w-20">
                  <Link
                    href={`/title/${it.title.slug}`}
                    title={it.title.title}
                    className="focus-visible:ring-ring block rounded-[var(--radius-poster)] focus:outline-none focus-visible:ring-2"
                  >
                    <GeneratedCover
                      id={it.title.id}
                      title={it.title.title}
                      type={it.title.type}
                      coverUrl={it.title.coverUrl}
                      size="xs"
                    />
                    {/* Tiles are too small for the poster's own title text. */}
                    <span className="text-text mt-1 line-clamp-2 block text-[11px] leading-tight font-semibold wrap-anywhere">
                      {it.title.title}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
