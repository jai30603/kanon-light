import * as React from "react";
import { Sparkles, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LevelChipProps {
  level: number;
  aura: number;
  className?: string;
}

/** Compact "Lv 4 · 37 aura" chip for profiles. Server-safe. */
export function LevelChip({ level, aura, className }: LevelChipProps) {
  return (
    <span
      className={cn(
        "border-border bg-surface-2 text-text-soft inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold",
        className
      )}
    >
      <span className="inline-flex items-center gap-1">
        <TrendingUp aria-hidden="true" className="text-accent-fg h-3.5 w-3.5" />
        <span className="tabular-nums">Level {level}</span>
      </span>
      <span aria-hidden="true" className="text-muted">
        ·
      </span>
      <span className="inline-flex items-center gap-1">
        <Sparkles aria-hidden="true" className="text-violet-fg h-3.5 w-3.5" />
        <span className="tabular-nums">{aura} aura</span>
      </span>
    </span>
  );
}
