"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Title } from "@/lib/types";
import { RatingBadge } from "@/components/ui/badge";
import {
  GeneratedCover,
  CoverAspectRatio,
  CoverSize,
} from "@/components/ui/generated-cover";
import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { cn } from "@/lib/utils";

export interface TitlePosterFrameProps {
  id?: string;
  title: string;
  type: Title["type"] | string;
  year?: number | string | null;
  format?: string | null;
  coverUrl?: string | null;
  score?: number | null;
  aspectRatio?: CoverAspectRatio;
  size?: CoverSize;
  showTypeBadge?: boolean;
  showDetails?: boolean;
  showRating?: boolean;
  href?: string;
  className?: string;
}

/**
 * Shared 2:3 poster frame with subtle inner highlight, corner type & rating badges,
 * and overflow-hidden zoom on hover. When href is provided, renders a focusable Link.
 */
export function TitlePosterFrame({
  id,
  title,
  type,
  year,
  format,
  coverUrl,
  score,
  aspectRatio = "poster",
  size = "md",
  showTypeBadge = true,
  showDetails = true,
  showRating = true,
  href,
  className,
}: TitlePosterFrameProps) {
  const frame = (
    <div
      className={cn(
        "border-border group-hover:border-accent-fg/50 group-hover:glow-soft relative overflow-hidden rounded-2xl border transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg motion-reduce:transition-none motion-reduce:group-hover:translate-y-0",
        className
      )}
    >
      <GeneratedCover
        id={id}
        title={title}
        type={type}
        year={year}
        format={format}
        coverUrl={coverUrl}
        aspectRatio={aspectRatio}
        showTypeBadge={showTypeBadge}
        showDetails={showDetails}
        size={size}
        className="rounded-none border-0 transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
      <div
        aria-hidden="true"
        className="from-background/70 pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      {showRating && score && (
        <div className="absolute top-2 right-2 z-20">
          <RatingBadge score={score} />
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="focus-visible:ring-ring focus-visible:ring-offset-background block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
      >
        {frame}
      </Link>
    );
  }

  return frame;
}

export interface TitleCardProps {
  title: Title;
  aspectRatio?: CoverAspectRatio;
  showRating?: boolean;
  className?: string;
  priority?: boolean;
}

export function TitleCard({
  title,
  aspectRatio = "poster",
  showRating = true,
  className,
}: TitleCardProps) {
  const prefersReduced = usePrefersReducedMotion();

  return (
    <motion.div
      whileHover={
        prefersReduced
          ? undefined
          : { y: -4, transition: { duration: 0.15, ease: "easeOut" } }
      }
      className={cn("group relative flex flex-col select-none", className)}
    >
      <TitlePosterFrame
        id={title.id}
        title={title.title}
        type={title.type}
        year={title.year}
        format={title.format}
        coverUrl={title.coverImageUrl}
        score={title.score}
        aspectRatio={aspectRatio}
        size="md"
        showTypeBadge={true}
        showDetails={true}
        showRating={showRating}
        href={`/title/${title.slug}`}
      />

      {/* Under-card Title & Category Details */}
      <div className="mt-2.5 space-y-1 px-1">
        <Link
          href={`/title/${title.slug}`}
          className="text-text group-hover:text-accent-fg font-heading focus-visible:ring-ring line-clamp-2 min-h-[2lh] rounded-sm text-xs leading-snug font-bold transition-colors focus:outline-none focus-visible:ring-2"
          title={title.title}
        >
          {title.title}
        </Link>
        <div className="text-muted flex items-center justify-between gap-2 text-xs">
          <span className="truncate">
            {title.genres.slice(0, 2).join(" · ") || title.format}
          </span>
          <TitleStatusLabel status={title.status} type={title.type} />
        </div>
      </div>
    </motion.div>
  );
}

/** Small text label for titles still airing/publishing or not out yet. */
export function TitleStatusLabel({
  status,
  type,
}: {
  status: Title["status"];
  type: Title["type"];
}) {
  if (status === "releasing") {
    return (
      <span className="text-accent-fg inline-flex shrink-0 items-center gap-1 font-semibold">
        <span
          aria-hidden="true"
          className="bg-accent-fg size-1.5 rounded-full motion-safe:animate-pulse"
        />
        {type === "anime" ? "Airing" : "Publishing"}
      </span>
    );
  }
  if (status === "upcoming") {
    return <span className="text-info shrink-0 font-semibold">Upcoming</span>;
  }
  return null;
}
