import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { MediaType } from "@/lib/types";

const badgeVariants = cva(
  "inline-flex items-center rounded-[var(--radius-button)] border px-2 py-0.5 text-xs font-semibold tracking-wide transition-colors focus:outline-none focus:ring-1 focus:ring-primary select-none",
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

// Specialized TypeBadge (Anime, Manga, Manhwa) — Fixed decoupled token colors
export function TypeBadge({
  type,
  className,
  size = "sm",
}: {
  type: MediaType;
  className?: string;
  size?: "sm" | "default";
}) {
  const typeConfig: Record<
    MediaType,
    { label: string; variant: "orange" | "cyan" | "amber" }
  > = {
    anime: { label: "ANIME", variant: "orange" },
    manhwa: { label: "MANHWA", variant: "cyan" },
    manga: { label: "MANGA", variant: "amber" },
  };

  const config = typeConfig[type] || {
    label: type.toUpperCase(),
    variant: "default",
  };

  return (
    <Badge
      variant={config.variant}
      size={size}
      className={cn("font-mono font-bold tracking-wider uppercase", className)}
    >
      {config.label}
    </Badge>
  );
}

// Specialized RatingBadge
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
        "border-border bg-surface text-text inline-flex items-center gap-1 rounded-[var(--radius-button)] border px-1.5 py-0.5 font-mono text-xs font-semibold shadow-xs",
        className
      )}
    >
      <Star className="fill-amber text-amber h-3 w-3" />
      <span>{score.toFixed(1)}</span>
    </div>
  );
}

// Specialized GenreChip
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
        "inline-flex items-center rounded-[var(--radius-button)] border px-2.5 py-0.5 text-xs font-medium transition-all",
        selected
          ? "border-primary bg-primary text-primary-foreground shadow-xs"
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
