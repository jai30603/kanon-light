"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { MockTitle } from "@/lib/mock/data";
import { TypeBadge, RatingBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Sparkles } from "lucide-react";

export interface TitleCardProps {
  title: MockTitle;
  aspectRatio?: "poster" | "square" | "wide";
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
  const aspectClass =
    aspectRatio === "poster"
      ? "aspect-[2/3]"
      : aspectRatio === "wide"
        ? "aspect-[16/9]"
        : "aspect-square";

  return (
    <motion.div
      whileHover={{ y: -4, transition: { duration: 0.15, ease: "easeOut" } }}
      className={cn("group relative flex flex-col select-none", className)}
    >
      <Link
        href={`/title/${title.slug}`}
        className="focus-visible:ring-primary block rounded-[var(--radius-card)] focus:outline-none focus-visible:ring-2"
      >
        {/* Cover Container - Generated CSS Placeholder (No external images) */}
        <div
          className={cn(
            "border-border group-hover:border-primary/50 relative w-full overflow-hidden rounded-[var(--radius-card)] border bg-gradient-to-br transition-all duration-200 group-hover:shadow-lg",
            title.coverGradient,
            aspectClass
          )}
        >
          {/* Subtle patterned overlay */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-white/5 via-transparent to-black/60" />

          {/* Top Metadata Badges */}
          <div className="absolute top-2 right-2 left-2 z-10 flex items-center justify-between gap-1">
            <TypeBadge type={title.type} size="sm" />
            {showRating && <RatingBadge score={title.score} />}
          </div>

          {/* Center Graphic & Typography Placeholder */}
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
            <div className="bg-surface/40 text-text-secondary group-hover:text-primary mb-2 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 backdrop-blur-sm transition-all group-hover:scale-110">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="font-heading text-text line-clamp-2 px-1 text-sm font-bold tracking-tight">
              {title.title}
            </span>
            <span className="text-text-secondary/80 mt-0.5 line-clamp-1 font-mono text-[10px]">
              {title.nativeTitle}
            </span>
          </div>

          {/* Bottom gradient shadow for readable bottom details */}
          <div className="from-background/95 text-muted absolute inset-x-0 bottom-0 flex h-16 items-end justify-between bg-gradient-to-t to-transparent p-2 font-mono text-[11px]">
            <span>{title.releaseYear}</span>
            <span className="max-w-[100px] truncate text-right">
              {title.format}
            </span>
          </div>
        </div>
      </Link>

      {/* Under-card title and details */}
      <div className="mt-2 space-y-0.5 px-0.5">
        <Link
          href={`/title/${title.slug}`}
          className="text-text hover:text-primary block truncate text-xs font-medium transition-colors focus:outline-none"
          title={title.title}
        >
          {title.title}
        </Link>
        <div className="text-muted flex items-center justify-between text-[11px]">
          <span className="truncate">{title.genres[0]}</span>
          <span className="font-mono">#{title.rank}</span>
        </div>
      </div>
    </motion.div>
  );
}
