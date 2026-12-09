"use client";

import * as React from "react";
import { motion } from "motion/react";
import {
  calculateVerdictScore,
  listVerdictsInOrder,
} from "@/lib/verdict-config";
import { cn } from "@/lib/utils";
import { Gauge } from "lucide-react";

export interface VerdictDistribution {
  1: number; // Skip
  2: number; // Not for Me
  3: number; // One Time
  4: number; // Solid
  5: number; // Masterpiece
  6: number; // Goated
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
    (distribution[4] || 0) +
    (distribution[5] || 0) +
    (distribution[6] || 0);

  // If below threshold, show awaiting consensus state
  if (total < minVotesThreshold) {
    return (
      <div
        className={cn(
          "glass flex flex-col space-y-4 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)] select-none",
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
          <div className="bg-surface-2 text-text-secondary border-border flex h-12 w-12 items-center justify-center rounded-xl border">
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

  const percentages: Record<number, number> = {
    1: Math.round(((distribution[1] || 0) / safeTotal) * 100),
    2: Math.round(((distribution[2] || 0) / safeTotal) * 100),
    3: Math.round(((distribution[3] || 0) / safeTotal) * 100),
    4: Math.round(((distribution[4] || 0) / safeTotal) * 100),
    5: Math.round(((distribution[5] || 0) / safeTotal) * 100),
    6: Math.round(((distribution[6] || 0) / safeTotal) * 100),
  };

  const weightedScore = calculateVerdictScore(distribution);
  const weightedAvg = weightedScore.toFixed(1);

  const arcRadius = 74;
  const arcLength = Math.PI * arcRadius; // ~232.47
  const fillRatio = Math.min(Math.max(weightedScore / 10, 0), 1);
  const strokeDashoffset = arcLength * (1 - fillRatio);

  return (
    <div
      className={cn(
        "glass flex flex-col space-y-4 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)] select-none",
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
          <span className="text-accent-fg font-mono text-xs font-semibold tracking-wider uppercase">
            Aggregated
          </span>
        </div>
      </div>

      {/* Semicircle Gauge (Solid Flat Matte Arc Track) */}
      <div className="relative mx-auto flex w-full max-w-[240px] flex-col items-center justify-center pt-2 pb-1">
        <svg
          viewBox="0 0 200 115"
          className="h-auto w-full max-w-[220px] overflow-visible"
        >
          {/* Background Arc Track */}
          <path
            d="M 26 105 A 74 74 0 0 1 174 105"
            fill="none"
            stroke="var(--surface-2)"
            strokeWidth="14"
            strokeLinecap="round"
          />

          {/* Smooth Filled Solid Matte Arc Track */}
          <motion.path
            d="M 26 105 A 74 74 0 0 1 174 105"
            fill="none"
            stroke="var(--accent-fg)"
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

        {/* Center Scoreboard & Total Votes Label */}
        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex flex-col items-center justify-center text-center">
          <div className="flex items-baseline justify-center gap-1">
            <span className="font-heading text-text font-mono text-3xl font-black tracking-tight tabular-nums sm:text-4xl">
              {weightedAvg}
            </span>
            <span className="text-muted font-mono text-xs font-semibold">
              /10
            </span>
          </div>
          <div className="mt-0.5 flex items-center justify-center text-xs">
            <span className="text-muted font-mono text-[11px] tabular-nums">
              {total.toLocaleString()}{" "}
              {total === 1 ? "total vote" : "total votes"}
            </span>
          </div>
        </div>
      </div>

      {/* Breakdown Legend: Vertical line-by-line list (best to worst) */}
      {showLegend && (
        <div className="border-border/40 flex flex-col space-y-1.5 border-t pt-3">
          {listVerdictsInOrder("best").map((option) => {
            const Icon = option.icon;
            return (
              <div
                key={option.level}
                className="bg-surface-2/60 border-border/50 flex items-center justify-between gap-3 rounded-xl border px-3 py-1.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Icon
                    aria-hidden="true"
                    className={cn("h-3.5 w-3.5 shrink-0", option.textClass)}
                  />
                  <span className="text-text font-medium whitespace-nowrap">
                    {option.label}
                  </span>
                </div>
                <div className="flex shrink-0 items-center">
                  <span className="text-text-secondary font-mono text-xs font-semibold tabular-nums">
                    {percentages[option.level] ?? 0}%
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
