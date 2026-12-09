import * as React from "react";
import Link from "next/link";
import { GeneratedCover } from "@/components/ui/generated-cover";
import type { TitleLite } from "@/features/platform/title-lite";
import { cn } from "@/lib/utils";

export interface PosterTileProps {
  title: TitleLite;
  /** One short line under the title (e.g. "Loved by 3 people with your taste"). */
  caption?: React.ReactNode;
  /** Overlay in the poster's top-left corner (rank number, verdict chip). */
  badge?: React.ReactNode;
  /** 0..1 progress bar under the poster. */
  progress?: number | null;
  progressLabel?: string;
  className?: string;
}

/** Poster + title link used by every platform v2 shelf and grid. */
export function PosterTile({
  title,
  caption,
  badge,
  progress,
  progressLabel,
  className,
}: PosterTileProps) {
  const meta = [title.year, title.format].filter(Boolean).join(" · ");
  const pct =
    progress === null || progress === undefined
      ? null
      : Math.round(Math.max(0, Math.min(1, progress)) * 100);
  return (
    <Link
      href={`/title/${title.slug}`}
      className={cn(
        "group focus-visible:ring-ring flex min-w-0 flex-col gap-2 rounded-[var(--radius-poster)] focus:outline-none focus-visible:ring-2",
        className
      )}
    >
      <div className="relative transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
        <GeneratedCover
          id={title.id}
          title={title.title}
          type={title.type}
          year={title.year}
          format={title.format}
          coverUrl={title.coverUrl}
          size="responsive"
          showTypeBadge
          className="shadow-md"
        />
        {badge && <div className="absolute top-2 left-2 z-10">{badge}</div>}
      </div>
      {pct !== null && (
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label={progressLabel ?? `${pct}% done`}
          className="bg-surface-2 h-1.5 w-full overflow-hidden rounded-full"
        >
          <div
            className="bg-gradient-brand h-full rounded-full"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
      <div className="min-w-0 space-y-0.5">
        <p className="text-text group-hover:text-accent-fg line-clamp-2 text-sm leading-snug font-semibold transition-colors">
          {title.title}
        </p>
        {meta && <p className="text-muted text-xs">{meta}</p>}
        {caption && (
          <div className="text-text-secondary text-xs">{caption}</div>
        )}
      </div>
    </Link>
  );
}
