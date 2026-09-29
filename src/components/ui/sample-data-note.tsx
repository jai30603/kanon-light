import * as React from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SampleDataNoteProps {
  label?: string;
  variant?: "inline" | "badge" | "card";
  className?: string;
}

/**
 * Shared indicator component rendered wherever mock/preview data (e.g. sample reviews,
 * mock verdict distribution, mock library state) is currently displayed.
 * Centralized so all mock disclaimers can be easily audited and removed in Phases 5-7.
 */
export function SampleDataNote({
  label = "Sample Preview Data — Backend tracking & reviews engine arriving in upcoming phases",
  variant = "inline",
  className,
}: SampleDataNoteProps) {
  if (variant === "badge") {
    return (
      <span
        className={cn(
          "border-amber/30 text-amber inline-flex items-center gap-1 rounded-[var(--radius-button)] border bg-amber-950/20 px-2 py-0.5 font-mono text-[10px] font-medium",
          className
        )}
      >
        <Info className="h-3 w-3 shrink-0" />
        <span>Sample Data</span>
      </span>
    );
  }

  if (variant === "card") {
    return (
      <div
        className={cn(
          "border-amber/30 text-amber flex items-start gap-2.5 rounded-[var(--radius-card)] border bg-amber-950/15 p-3 text-xs leading-relaxed",
          className
        )}
      >
        <Info className="text-amber h-4 w-4 shrink-0 translate-y-0.5" />
        <p className="font-mono text-[11px] text-amber-200/90">{label}</p>
      </div>
    );
  }

  return (
    <p
      className={cn(
        "text-muted flex items-center gap-1.5 font-mono text-[11px]",
        className
      )}
    >
      <Info className="text-amber h-3 w-3 shrink-0" />
      <span>{label}</span>
    </p>
  );
}
