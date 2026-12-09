import "server-only";
import { getPlatformFeatures } from "@/features/platform/config";
import { queryRows } from "@/features/platform/run";
import { logger } from "@/lib/logger";
import { buildAwardQuery } from "./sql";
import type { EarnReason } from "./rules";

/**
 * Awards EXP, coins or aura for one event. Call after the main action has
 * succeeded. Never throws and never fails the caller: a missing table
 * (before migration 0035), a duplicate event or a reached cap is silent.
 */
export async function awardBestEffort(
  userId: string,
  reason: EarnReason,
  refKey: string
): Promise<void> {
  try {
    const features = await getPlatformFeatures();
    if (!features.economy) return;
    await queryRows(buildAwardQuery(userId, reason, refKey.slice(0, 200)));
  } catch (err) {
    logger.warn("awardBestEffort failed", { reason, err });
  }
}
