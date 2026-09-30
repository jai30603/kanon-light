"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { VERDICT_CONFIG, type VerdictLevel } from "@/lib/verdict-config";
import { cn } from "@/lib/utils";
import { Gauge } from "lucide-react";

export interface VerdictDistribution {
  1: number; // Skip
  2: number; // Decent
  3: number; // Recommended
  4: number; // Masterpiece
}

export interface VerdictMeterProps {
  distribution: VerdictDistribution;
  className?: string;
  showLegend?: boolean;
  minVotesThreshold?: number;
}

export function VerdictMeter({
  distribution,
  className,
  showLegend = true,
  minVotesThreshold = 3,
}: VerdictMeterProps) {
  const total =
    (distribution[1] || 0) +
    (distribution[2] || 0) +
    (distribution[3] || 0) +
    (distribution[4] || 0);

  // If below threshold, show awaiting consensus state
  if (total < minVotesThreshold) {
    return (
      <div
        className={cn(
          "border-border bg-surface flex flex-col space-y-4 rounded-[var(--radius-panel)] border p-5 select-none",
          className
        )}
      >
        <div className="border-border/40 flex items-center justify-between border-b pb-3 text-left">
          <div>
            <h3 className="font-heading text-text text-sm font-bold">
              Community Verdict
            </h3>
            <p className="text-text-secondary text-[11px]">
              {total} {total === 1 ? "verdict" : "verdicts"} logged
            </p>
          </div>
          <div className="text-right">
            <span className="text-muted font-mono text-xs font-semibold">
              —/10
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center space-y-3 py-6 text-center">
          <div className="bg-surface-2 text-text-secondary border-border flex h-12 w-12 items-center justify-center rounded-full border shadow-xs">
            <Gauge className="text-muted h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="font-heading text-text text-sm font-bold">
              Awaiting Community Consensus
            </p>
            <p className="text-muted mx-auto max-w-xs text-xs leading-relaxed">
              Requires at least {minVotesThreshold} member ratings ({total}/
              {minVotesThreshold} logged). Rate this title to help establish
              consensus!
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Prevent divide by zero
  const safeTotal = total > 0 ? total : 1;

  const percentages = {
    1: Math.round(((distribution[1] || 0) / safeTotal) * 100),
    2: Math.round(((distribution[2] || 0) / safeTotal) * 100),
    3: Math.round(((distribution[3] || 0) / safeTotal) * 100),
    4: Math.round(((distribution[4] || 0) / safeTotal) * 100),
  };

  // Rescaled score from 1-4 mapped to full 0-10 scale (Skip=0.0, Decent=3.3, Recommended=6.7, Masterpiece=10.0)
  // formula: score = ((average_tier - 1) / 3) * 10
  const avgTier =
    (distribution[1] * 1 +
      distribution[2] * 2 +
      distribution[3] * 3 +
      distribution[4] * 4) /
    total;
  const weightedScore = Math.max(0, Math.min(10, ((avgTier - 1) / 3) * 10));
  const weightedAvg = weightedScore.toFixed(1);

  // Top verdict level
  const dominantTier = ([4, 3, 2, 1] as VerdictLevel[]).reduce(
    (max, lvl) =>
      (distribution[lvl] || 0) > (distribution[max] || 0) ? lvl : max,
    4 as VerdictLevel
  );

  const arcRadius = 74;
  const arcLength = Math.PI * arcRadius; // ~232.47
  const fillRatio = Math.min(Math.max(weightedScore / 10, 0), 1);
  const strokeDashoffset = arcLength * (1 - fillRatio);

  return (
    <div
      className={cn(
        "border-border bg-surface flex flex-col space-y-4 rounded-[var(--radius-panel)] border p-5 select-none",
        className
      )}
    >
      {/* Header */}
      <div className="border-border/40 flex items-center justify-between border-b pb-3">
        <div>
          <h3 className="font-heading text-text text-sm font-bold">
            Community Verdict
          </h3>
          <p className="text-text-secondary text-[11px]">
            {total.toLocaleString()} total verdicts logged
          </p>
        </div>
        <div className="text-right">
          <span className="text-brand-orange font-mono text-xs font-semibold tracking-wider uppercase">
            Aggregated
          </span>
        </div>
      </div>

      {/* Semicircle Gauge (Option A: Brand Gradient Filled Track) */}
      <div className="relative mx-auto flex w-full max-w-[240px] flex-col items-center justify-center pt-2 pb-1">
        <svg
          viewBox="0 0 200 115"
          className="h-auto w-full max-w-[220px] overflow-visible"
        >
          <defs>
            <linearGradient
              id="brandVerdictArc"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <stop offset="0%" stopColor="var(--brand-orange)" />
              <stop offset="100%" stopColor="var(--brand-red)" />
            </linearGradient>
          </defs>

          {/* Background Arc Track */}
          <path
            d="M 26 105 A 74 74 0 0 1 174 105"
            fill="none"
            stroke="var(--surface-2)"
            strokeWidth="14"
            strokeLinecap="round"
          />

          {/* Smooth Filled Brand Gradient Arc Track */}
          <motion.path
            d="M 26 105 A 74 74 0 0 1 174 105"
            fill="none"
            stroke="url(#brandVerdictArc)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={arcLength}
            initial={{ strokeDashoffset: arcLength }}
            animate={{ strokeDashoffset }}
            transition={{
              duration: 0.8,
              ease: "easeOut",
            }}
          />
        </svg>

        {/* Center Scoreboard & Dominant Label */}
        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex flex-col items-center justify-center text-center">
          <div className="flex items-baseline justify-center gap-1">
            <span className="font-heading text-text font-mono text-3xl font-black tracking-tight tabular-nums sm:text-4xl">
              {weightedAvg}
            </span>
            <span className="text-muted font-mono text-xs font-semibold">
              /10
            </span>
          </div>
          <div className="mt-0.5 flex items-center justify-center gap-1.5 text-xs">
            <span className="text-muted font-mono text-[10px] tracking-wider uppercase">
              Dominant:
            </span>
            <span
              className={cn(
                "font-heading font-bold",
                VERDICT_CONFIG[dominantTier].textClass
              )}
            >
              {VERDICT_CONFIG[dominantTier].label}
            </span>
          </div>
        </div>
      </div>

      {/* Breakdown Legend: Vertical line-by-line list to prevent any truncation */}
      {showLegend && (
        <div className="border-border/40 flex flex-col space-y-1.5 border-t pt-3">
          {([1, 2, 3, 4] as VerdictLevel[]).map((lvl) => {
            const option = VERDICT_CONFIG[lvl];
            return (
              <div
                key={lvl}
                className="bg-surface-2/60 border-border/50 flex items-center justify-between gap-3 rounded-[var(--radius-button)] border px-3 py-1.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className="h-2 w-2 shrink-0 rounded-full shadow-xs"
                    style={{ backgroundColor: option.colorVar }}
                  />
                  <span className="text-text font-medium whitespace-nowrap">
                    {option.label}
                  </span>
                </div>
                <div className="flex shrink-0 items-center">
                  <span className="text-text-secondary font-mono text-xs font-semibold tabular-nums">
                    {percentages[lvl]}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
