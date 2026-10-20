import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { MediaType } from "@/lib/types";

const badgeVariants = cva(
  "inline-flex items-center rounded-none border px-2 py-0.5 text-xs font-semibold tracking-wide transition-colors focus:outline-none focus:ring-1 focus:ring-primary select-none",
  {
    variants: {
      variant: {
        default: "border-border bg-surface-2 text-text",
        primary: "border-primary/40 bg-primary/15 text-primary",
        orange: "border-brand-orange/40 bg-brand-orange/15 text-brand-orange",
        purple: "border-purple/40 bg-purple/15 text-purple",
        cyan: "border-cyan/40 bg-cyan/15 text-cyan",
        amber: "border-amber/40 bg-amber/15 text-amber",
        rose: "border-rose/40 bg-rose/15 text-rose",
        success: "border-success/40 bg-success/15 text-success",
        danger: "border-danger/40 bg-danger/15 text-danger",
        muted: "border-border bg-surface text-muted",
        outline: "border-border text-text-secondary bg-transparent",
      },
      size: {
        sm: "text-[10px] px-1.5 py-0.2",
        default: "text-xs px-2 py-0.5",
        lg: "text-xs px-2.5 py-1 font-medium",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <div
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    />
  );
}

// Specialized TypeBadge (Anime, Manga, Manhwa) — Solid background with maximum contrast over any cover art, sharp edges
export function TypeBadge({
  type,
  className,
  size = "sm",
}: {
  type: MediaType;
  className?: string;
  size?: "sm" | "default";
}) {
  const typeConfig: Record<MediaType, { label: string; style: string }> = {
    anime: {
      label: "ANIME",
      style: "bg-[#0B0C10] text-brand-orange border-brand-orange/60",
    },
    manhwa: {
      label: "MANHWA",
      style: "bg-[#0B0C10] text-cyan border-cyan/60",
    },
    manga: {
      label: "MANGA",
      style: "bg-[#0B0C10] text-amber border-amber/60",
    },
    novel: {
      label: "NOVEL",
      style: "bg-surface-2 text-text border-border",
    },
  };

  const config = typeConfig[type] || {
    label: (type as string).toUpperCase(),
    style: "bg-surface-2 text-text border-border",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-none border font-mono font-extrabold tracking-widest uppercase select-none",
        size === "sm"
          ? "px-1.5 py-0.5 text-[9px] leading-tight"
          : "px-2 py-0.5 text-[11px] leading-tight",
        config.style,
        className
      )}
    >
      {config.label}
    </span>
  );
}

// Specialized VerdictBadge (Skip, Decent, Recommended, Masterpiece) — Distinct sharp pill with flat indicator square
export function VerdictBadge({
  verdict,
  short = false,
  className,
}: {
  verdict: number;
  short?: boolean;
  className?: string;
}) {
  const level = verdict as 1 | 2 | 3 | 4;
  const configMap: Record<
    1 | 2 | 3 | 4,
    {
      label: string;
      shortLabel: string;
      bgClass: string;
      borderClass: string;
      textClass: string;
      dotClass: string;
    }
  > = {
    1: {
      label: "Skip",
      shortLabel: "Skip",
      bgClass: "bg-danger/15",
      borderClass: "border-danger/40",
      textClass: "text-danger",
      dotClass: "bg-danger",
    },
    2: {
      label: "Decent",
      shortLabel: "Decent",
      bgClass: "bg-amber/15",
      borderClass: "border-amber/40",
      textClass: "text-amber",
      dotClass: "bg-amber",
    },
    3: {
      label: "Recommended",
      shortLabel: "Rec",
      bgClass: "bg-cyan/15",
      borderClass: "border-cyan/40",
      textClass: "text-cyan",
      dotClass: "bg-cyan",
    },
    4: {
      label: "Masterpiece",
      shortLabel: "Peak",
      bgClass: "bg-purple/15",
      borderClass: "border-purple/40",
      textClass: "text-purple",
      dotClass: "bg-purple",
    },
  };

  const cfg = configMap[level] || configMap[2];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-none border px-2 py-0.5 text-xs font-semibold tracking-wide select-none",
        cfg.bgClass,
        cfg.borderClass,
        cfg.textClass,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-none", cfg.dotClass)} />
      <span>{short ? cfg.shortLabel : cfg.label}</span>
    </span>
  );
}

// Specialized RatingBadge — Sharp geometric badge
export function RatingBadge({
  score,
  className,
}: {
  score: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border-border bg-surface text-text inline-flex items-center gap-1 rounded-none border px-1.5 py-0.5 font-mono text-xs font-semibold shadow-xs",
        className
      )}
    >
      <Star className="fill-amber text-amber h-3 w-3" />
      <span>{score.toFixed(1)}</span>
    </div>
  );
}

// Specialized GenreChip — Sharp geometric filter chip
export function GenreChip({
  genre,
  selected = false,
  onClick,
  className,
}: {
  genre: string;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        "inline-flex items-center rounded-none border px-2.5 py-0.5 text-xs font-medium transition-all",
        selected
          ? "border-primary bg-primary text-primary-foreground font-semibold shadow-xs"
          : "border-border bg-surface-2 text-text-secondary hover:border-text-secondary/40 hover:text-text",
        onClick ? "cursor-pointer" : "cursor-default",
        className
      )}
    >
      {genre}
    </button>
  );
}

export { Badge, badgeVariants };
