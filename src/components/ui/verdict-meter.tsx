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
          "border-border bg-surface space-y-3 rounded-[var(--radius-panel)] border p-5 text-center select-none",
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
            <span className="text-muted font-mono text-sm">—/10</span>
          </div>
        </div>

        <div className="space-y-2 py-6">
          <div className="bg-surface-2 text-text-secondary border-border mx-auto flex h-10 w-10 items-center justify-center rounded-full border">
            <Gauge className="text-muted h-5 w-5" />
          </div>
          <p className="font-heading text-text text-sm font-semibold">
            Awaiting Community Consensus
          </p>
          <p className="text-muted mx-auto max-w-xs text-xs leading-relaxed">
            Requires at least {minVotesThreshold} member verdicts to calculate
            the consensus meter. Submit your rating to help shape the score!
          </p>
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

  // Weighted score from 1-4 mapped to 10
  const weightedAvg = (
    ((distribution[1] * 1 +
      distribution[2] * 2 +
      distribution[3] * 3 +
      distribution[4] * 4) /
      total) *
    2.5
  ).toFixed(1);

  // Top verdict level
  const dominantTier = ([4, 3, 2, 1] as VerdictLevel[]).reduce(
    (max, lvl) =>
      (distribution[lvl] || 0) > (distribution[max] || 0) ? lvl : max,
    4 as VerdictLevel
  );

  return (
    <div
      className={cn(
        "border-border bg-surface space-y-4 rounded-[var(--radius-panel)] border p-5 select-none",
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-heading text-text text-sm font-bold">
            Community Verdict
          </h3>
          <p className="text-text-secondary text-[11px]">
            {total.toLocaleString()} total verdicts logged
          </p>
        </div>
        <div className="text-right">
          <span className="text-primary font-mono text-xl font-extrabold">
            {weightedAvg}
          </span>
          <span className="text-muted font-mono text-[10px]">/10</span>
        </div>
      </div>

      {/* Semicircle Gauge (SVG) */}
      <div className="relative flex flex-col items-center justify-center pt-2">
        <svg viewBox="0 0 200 110" className="w-48 max-w-full overflow-visible">
          {/* Background arc track */}
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="var(--surface-2)"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Semicircle circumference = PI * 80 ~= 251.3 */}
          {(() => {
            const arcLength = Math.PI * 80; // ~251.32
            let currentOffset = 0;

            return ([1, 2, 3, 4] as VerdictLevel[]).map((lvl) => {
              const pct = (distribution[lvl] || 0) / safeTotal;
              const segmentLen = pct * arcLength;
              const dashArray = `${segmentLen} ${arcLength}`;
              const dashOffset = -currentOffset;
              currentOffset += segmentLen;

              return (
                <motion.path
                  key={lvl}
                  d="M 20 100 A 80 80 0 0 1 180 100"
                  fill="none"
                  stroke={VERDICT_CONFIG[lvl].colorVar}
                  strokeWidth="16"
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{
                    duration: 0.8,
                    delay: (lvl - 1) * 0.15,
                    ease: "easeOut",
                  }}
                />
              );
            });
          })()}
        </svg>

        {/* Center dominant label */}
        <div className="absolute bottom-1 flex flex-col items-center text-center">
          <span className="text-muted font-mono text-[10px] tracking-wider uppercase">
            Dominant
          </span>
          <span
            className={cn(
              "font-heading text-sm font-bold",
              VERDICT_CONFIG[dominantTier].textClass
            )}
          >
            {VERDICT_CONFIG[dominantTier].label}
          </span>
        </div>
      </div>

      {/* Breakdown Bar */}
      <div className="bg-surface-2 border-border/40 flex h-2 w-full overflow-hidden rounded-full border">
        {([1, 2, 3, 4] as VerdictLevel[]).map((lvl) => (
          <motion.div
            key={lvl}
            className="h-full"
            style={{
              backgroundColor: VERDICT_CONFIG[lvl].colorVar,
              width: `${percentages[lvl]}%`,
            }}
            initial={{ width: 0 }}
            animate={{ width: `${percentages[lvl]}%` }}
            transition={{ duration: 0.6, delay: 0.2 }}
          />
        ))}
      </div>

      {/* Legend Grid */}
      {showLegend && (
        <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
          {([1, 2, 3, 4] as VerdictLevel[]).map((lvl) => {
            const option = VERDICT_CONFIG[lvl];
            return (
              <div
                key={lvl}
                className="bg-surface-2/60 border-border/60 flex items-center gap-2 rounded-[var(--radius-button)] border px-2.5 py-1.5"
              >
                <div
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: option.colorVar }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-text truncate font-medium">
                      {option.shortLabel}
                    </span>
                    <span className="text-muted font-mono">
                      {percentages[lvl]}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
