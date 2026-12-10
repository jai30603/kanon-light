import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { MediaType } from "@/lib/types";
import { getVerdict } from "@/lib/verdict-config";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors focus:outline-none focus:ring-2 focus:ring-ring select-none",
  {
    variants: {
      variant: {
        default: "border-border bg-surface-2 text-text",
        primary: "border-primary/30 bg-accent-soft text-accent-fg",
        orange: "border-primary/30 bg-accent-soft text-accent-fg",
        success: "border-success/30 bg-success-subtle text-success",
        danger: "border-danger/30 bg-danger-subtle text-danger",
        muted: "border-border bg-surface text-muted",
        outline: "border-border text-text-secondary bg-transparent",
        purple: "border-purple/30 bg-purple/15 text-purple",
        cyan: "border-cyan/30 bg-cyan/15 text-cyan",
        amber: "border-amber/30 bg-amber/15 text-amber",
        rose: "border-rose/30 bg-rose/15 text-rose",
      },
      size: {
        sm: "text-[10px] px-2 py-0.5",
        default: "text-xs px-2.5 py-0.5",
        lg: "text-xs px-3 py-1 font-medium",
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

// Specialized TypeBadge Configuration (Anime, Manga, Manhwa, Novel) — Neutral token styling clearly distinct from verdict colors
export const TYPE_BADGE_CONFIG: Record<
  MediaType,
  { label: string; style: string }
> = {
  anime: {
    label: "ANIME",
    style:
      "border-border/80 bg-surface/90 text-text inline-flex items-center rounded-md border font-mono font-bold tracking-wider uppercase shadow-xs backdrop-blur-sm select-none",
  },
  manga: {
    label: "MANGA",
    style:
      "border-border/80 bg-surface/90 text-text inline-flex items-center rounded-md border font-mono font-bold tracking-wider uppercase shadow-xs backdrop-blur-sm select-none",
  },
  manhwa: {
    label: "MANHWA",
    style:
      "border-border/80 bg-surface/90 text-text inline-flex items-center rounded-md border font-mono font-bold tracking-wider uppercase shadow-xs backdrop-blur-sm select-none",
  },
  novel: {
    label: "NOVEL",
    style:
      "border-border/80 bg-surface/90 text-text inline-flex items-center rounded-md border font-mono font-bold tracking-wider uppercase shadow-xs backdrop-blur-sm select-none",
  },
};

export function TypeBadge({
  type,
  className,
  size = "sm",
}: {
  type: MediaType;
  className?: string;
  size?: "sm" | "default";
}) {
  const cfg = TYPE_BADGE_CONFIG[type] || {
    label: (type as string).toUpperCase(),
    style:
      "border-border/80 bg-surface/90 text-text inline-flex items-center rounded-md border font-mono font-bold tracking-wider uppercase shadow-xs backdrop-blur-sm select-none",
  };

  return (
    <span
      className={cn(
        cfg.style,
        size === "sm"
          ? "px-1.5 py-0.5 text-[9px] leading-tight"
          : "px-2 py-0.5 text-[11px] leading-tight",
        className
      )}
    >
      {cfg.label}
    </span>
  );
}

// Specialized VerdictBadge (6-tier: GOAT, Peak, Solid, Decent, Pass, Skip)
export function VerdictBadge({
  verdict,
  short = false,
  size = "md",
  className,
}: {
  verdict: number;
  short?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const cfg = getVerdict(verdict);
  const text = short ? cfg.shortLabel : cfg.label;

  return (
    <span
      aria-label={cfg.label}
      className={cn(
        "inline-flex items-center rounded-full border font-semibold whitespace-nowrap select-none",
        size === "sm"
          ? "h-[22px] gap-1.5 px-2 text-[11px]"
          : "h-[26px] gap-1.5 px-2.5 text-xs",
        cfg.chipClass,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "block shrink-0 rounded-full bg-current",
          size === "sm" ? "size-1.5" : "size-[7px]"
        )}
      />
      <span>{text}</span>
    </span>
  );
}

// Specialized RatingBadge — Rounded pill badge with star
export function RatingBadge({
  score,
  className,
}: {
  /** Community score; null or undefined renders nothing (no invented scores). */
  score: number | null | undefined;
  className?: string;
}) {
  if (score == null) return null;
  return (
    <div
      className={cn(
        "border-border bg-surface-2 text-text inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-xs font-semibold shadow-xs",
        className
      )}
    >
      <Star className="fill-amber text-amber h-3 w-3" />
      <span>{score.toFixed(1)}</span>
    </div>
  );
}

// Specialized GenreChip — Filter chip with pill radius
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
        "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-all",
        selected
          ? "border-primary bg-primary text-primary-foreground font-semibold shadow-xs"
          : "border-border bg-surface-2 text-text-secondary hover:border-text-secondary/40 hover:text-text",
        onClick ? "cursor-pointer active:scale-95" : "cursor-default",
        className
      )}
    >
      {genre}
    </button>
  );
}

export { Badge, badgeVariants };
