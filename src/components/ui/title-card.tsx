"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Title } from "@/lib/types";
import { RatingBadge } from "@/components/ui/badge";
import {
  GeneratedCover,
  CoverAspectRatio,
} from "@/components/ui/generated-cover";
import { cn } from "@/lib/utils";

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
  return (
    <motion.div
      whileHover={{ y: -4, transition: { duration: 0.15, ease: "easeOut" } }}
      className={cn("group relative flex flex-col select-none", className)}
    >
      <Link
        href={`/title/${title.slug}`}
        className="focus-visible:ring-primary block rounded-[var(--radius-card)] focus:outline-none focus-visible:ring-2"
      >
        <div className="border-border group-hover:border-primary/50 relative overflow-hidden rounded-[var(--radius-card)] border transition-all duration-200 group-hover:shadow-lg">
          {/* Deterministic Generated Cover Art with Poster image support */}
          <GeneratedCover
            id={title.id}
            title={title.title}
            type={title.type}
            year={title.year}
            format={title.format}
            coverUrl={title.coverImageUrl}
            aspectRatio={aspectRatio}
            showTypeBadge={true}
            showDetails={true}
            size="md"
          />

          {/* Top Right Rating Badge Overlay */}
          {showRating && title.score && (
            <div className="absolute top-2 right-2 z-20">
              <RatingBadge score={title.score} />
            </div>
          )}
        </div>
      </Link>

      {/* Under-card Title & Category Details */}
      <div className="mt-2.5 space-y-1 px-1">
        <Link
          href={`/title/${title.slug}`}
          className="text-text group-hover:text-primary font-heading block truncate text-xs font-bold transition-colors focus:outline-none"
          title={title.title}
        >
          {title.title}
        </Link>
        <div className="text-muted flex items-center justify-between font-mono text-[11px]">
          <span className="truncate">{title.genres[0] || title.type}</span>
          {title.rank && <span>#{title.rank}</span>}
        </div>
      </div>
    </motion.div>
  );
}
