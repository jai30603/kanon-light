import "server-only";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { getPlatformFeatures } from "@/features/platform/config";
import { queryRows } from "@/features/platform/run";
import { logger } from "@/lib/logger";
import { awardBestEffort } from "./award";
import { dayKey } from "./rules";
import { buildQualifyingCollectionQuery } from "./sql";

/**
 * Aura for the author when someone likes their review, post or collection.
 * Each giver counts once per UTC day for each author, whatever they like,
 * so mass-liking one person cannot farm aura. Self-likes never count.
 */
export async function awardAuraForLike(
  authorId: string,
  giverId: string
): Promise<void> {
  if (!authorId || authorId === giverId) return;
  await awardBestEffort(
    authorId,
    "aura_received",
    `like:${giverId}:${dayKey(new Date())}`
  );
}

/** Pays once per collection, the first time it is public with 5+ titles. */
export async function awardCollectionIfQualifies(
  userId: string,
  collectionId: string
): Promise<void> {
  try {
    const features = await getPlatformFeatures();
    if (!features.economy) return;
    const rows = await queryRows<{ id: string }>(
      buildQualifyingCollectionQuery(
        userId,
        collectionId,
        isDevUnpublishedMode()
      )
    );
    if (rows.length === 0) return;
    await awardBestEffort(
      userId,
      "collection_public",
      `collection:${collectionId}`
    );
  } catch (err) {
    logger.warn("awardCollectionIfQualifies failed", { err });
  }
}

/** Once-a-day visit reward. Safe to call on every page load. */
export async function awardDailyVisit(userId: string): Promise<void> {
  await awardBestEffort(userId, "daily_visit", `day:${dayKey(new Date())}`);
}
