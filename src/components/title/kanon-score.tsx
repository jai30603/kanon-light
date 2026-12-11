import * as React from "react";
import { BrandMark } from "@/components/ui/brand-mark";
import {
  MIN_SCORE_RATINGS,
  SCORE_LABEL,
  communityScore,
  tierForScore,
  type VerdictLevel,
  type VerdictTier,
} from "@/lib/verdict-config";
import { cn } from "@/lib/utils";

export type VerdictCounts = Record<VerdictLevel, number>;

export interface ScoreSummary {
  /** 0-10 Kanon Score, null below MIN_SCORE_RATINGS verdicts. */
  score: number | null;
  total: number;
  /** The verdict tier the score sits in (null without a score). */
  tier: VerdictTier | null;
}

export function summarizeScore(counts: VerdictCounts): ScoreSummary {
  const total = (Object.values(counts) as number[]).reduce((a, b) => a + b, 0);
  const score = communityScore(counts);
  return { score, total, tier: score === null ? null : tierForScore(score) };
}

export function formatVerdictCount(total: number): string {
  return `${total.toLocaleString("en-US")} ${total === 1 ? "verdict" : "verdicts"}`;
}

/** Chip such as "Leans Peak", in the tier's own verdict colours. */
export function LeansChip({
  tier,
  prefix = "Leans",
  className,
}: {
  tier: VerdictTier;
  prefix?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold",
        tier.chipClass,
        className
      )}
    >
      {prefix} {tier.label}
    </span>
  );
}

/** Compact Kanon Score badge for the title hero. */
export function KanonScoreBadge({ counts }: { counts: VerdictCounts }) {
  const { score, total, tier } = summarizeScore(counts);
  return (
    <a
      href="#verdict"
      aria-label={
        score === null
          ? `${SCORE_LABEL}: not enough verdicts yet`
          : `${SCORE_LABEL} ${score.toFixed(1)} out of 10 from ${formatVerdictCount(total)}`
      }
      className="glass hover:border-border-hover focus-visible:ring-ring flex items-center gap-3 rounded-2xl border py-2.5 pr-4 pl-3 transition-colors focus:outline-none focus-visible:ring-2"
    >
      <BrandMark size={34} title="" aria-hidden="true" />
      <span className="leading-tight">
        {score === null ? (
          <>
            <span className="font-heading text-text block text-base font-bold">
              Not scored yet
            </span>
            <span className="text-text-secondary block text-[11px]">
              {SCORE_LABEL} · {Math.min(total, MIN_SCORE_RATINGS)}/
              {MIN_SCORE_RATINGS} verdicts
            </span>
          </>
        ) : (
          <>
            <span className="flex items-baseline gap-1">
              <span className="font-heading text-text text-2xl font-extrabold tabular-nums">
                {score.toFixed(1)}
              </span>
              <span className="text-muted text-xs">/10</span>
            </span>
            <span className="text-text-secondary block text-[11px]">
              {SCORE_LABEL} · {formatVerdictCount(total)}
            </span>
          </>
        )}
      </span>
      {tier && <LeansChip tier={tier} className="ml-1" />}
    </a>
  );
}
