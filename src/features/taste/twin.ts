/**
 * Taste Twin pure evaluation rules.
 *
 * A pair qualifies as a Taste Twin when:
 * 1. twinEnabled is true (admin master switch)
 * 2. matchPercent >= twinMinPercent (default 85, bounds 50-100)
 * 3. sharedCount >= twinMinShared (default 25, bounds 5-200)
 *
 * Evaluated purely at read time from the same numbers already computed.
 * No stored badge, no notification, no DB writes.
 */

export interface IsTasteTwinParams {
  matchPercent: number | null;
  sharedCount: number;
  twinEnabled?: boolean;
  twinMinPercent?: number;
  twinMinShared?: number;
}

export function isTasteTwin({
  matchPercent,
  sharedCount,
  twinEnabled = true,
  twinMinPercent = 85,
  twinMinShared = 25,
}: IsTasteTwinParams): boolean {
  if (!twinEnabled) return false;
  if (matchPercent === null || typeof matchPercent !== "number") return false;
  return matchPercent >= twinMinPercent && sharedCount >= twinMinShared;
}
