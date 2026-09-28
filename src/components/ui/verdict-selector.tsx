"use client";

import * as React from "react";
import {
  VERDICT_CONFIG,
  VERDICT_LEVELS,
  type VerdictLevel,
} from "@/lib/verdict-config";
import { cn } from "@/lib/utils";
import { ThumbsDown, ThumbsUp, Sparkles, Award } from "lucide-react";

export interface VerdictSelectorProps {
  value?: VerdictLevel | null;
  onChange: (level: VerdictLevel) => void;
  size?: "sm" | "default" | "lg";
  className?: string;
}

const VERDICT_ICONS = {
  1: ThumbsDown,
  2: ThumbsUp,
  3: Sparkles,
  4: Award,
};

export function VerdictSelector({
  value,
  onChange,
  size = "default",
  className,
}: VerdictSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Select your verdict"
      className={cn("grid grid-cols-2 gap-2 sm:grid-cols-4", className)}
    >
      {VERDICT_LEVELS.map((lvl) => {
        const option = VERDICT_CONFIG[lvl];
        const isSelected = value === lvl;
        const Icon = VERDICT_ICONS[lvl];

        return (
          <button
            key={lvl}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(lvl)}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-[var(--radius-button)] border p-2.5 text-center transition-all select-none",
              size === "sm" ? "p-2" : size === "lg" ? "p-3.5" : "p-2.5",
              isSelected
                ? `${option.bgClass} ${option.borderClass} ${option.textClass} shadow-sm ring-1 ring-current ring-offset-0`
                : "border-border bg-surface-2 text-text-secondary hover:border-text-secondary/40 hover:bg-elevated hover:text-text"
            )}
          >
            <Icon
              className={cn(
                "mb-1.5",
                size === "sm"
                  ? "h-4 w-4"
                  : size === "lg"
                    ? "h-6 w-6"
                    : "h-5 w-5",
                isSelected ? option.textClass : "text-muted"
              )}
            />
            <span className="text-xs font-semibold">{option.label}</span>
            <span className="text-muted mt-0.5 hidden font-mono text-[10px] sm:inline">
              Tier {lvl}
            </span>
          </button>
        );
      })}
    </div>
  );
}
