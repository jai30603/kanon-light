import type { VerdictLevel } from "@/lib/verdict-config";
import type { VerdictSummary } from "@/features/ratings/queries";
import type { VerdictCounts } from "@/components/title/kanon-score";

export function summaryToCounts(s: VerdictSummary): VerdictCounts {
  return {
    1: s.v1Count,
    2: s.v2Count,
    3: s.v3Count,
    4: s.v4Count,
    5: s.v5Count,
    6: s.v6Count,
  };
}

/** Moves one verdict from `from` to `to` (either may be null). */
export function moveVerdict(
  counts: VerdictCounts,
  from: VerdictLevel | null,
  to: VerdictLevel | null
): VerdictCounts {
  const next = { ...counts };
  if (from) next[from] = Math.max(0, next[from] - 1);
  if (to) next[to] += 1;
  return next;
}
