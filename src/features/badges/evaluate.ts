import "server-only";

import { awardBestEffort } from "@/features/economy/award";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCachedBadgesConfigSetting } from "@/features/admin/settings-query";
import { getBadgeStats } from "./queries";
import { evaluateBadgeRules } from "./rules";
import type { BadgeKey } from "./definitions";

async function attemptAward(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  userId: string,
  qualifying: Array<{ key: BadgeKey; earnedAt: Date }>
): Promise<string[]> {
  const existingRows = await tx
    .select({
      badgeKey: schema.userBadges.badgeKey,
      featuredPosition: schema.userBadges.featuredPosition,
    })
    .from(schema.userBadges)
    .where(eq(schema.userBadges.userId, userId));

  const existingKeys = new Set<string>(existingRows.map((r) => r.badgeKey));
  const unawarded = qualifying.filter((q) => !existingKeys.has(q.key));

  if (unawarded.length === 0) {
    return [];
  }

  // Find currently occupied featured positions (1, 2, 3)
  const usedPositions = new Set<number>();
  for (const row of existingRows) {
    if (row.featuredPosition !== null && row.featuredPosition !== undefined) {
      usedPositions.add(Number(row.featuredPosition));
    }
  }

  // Available slots out of [1, 2, 3]
  const availableSlots = [1, 2, 3].filter((p) => !usedPositions.has(p));

  // Sort unawarded badges chronologically by earnedAt asc
  const sortedUnawarded = [...unawarded].sort(
    (a, b) => a.earnedAt.getTime() - b.earnedAt.getTime()
  );

  const rowsToInsert = sortedUnawarded.map((item, idx) => {
    const slot = idx < availableSlots.length ? availableSlots[idx] : null;
    return {
      userId,
      badgeKey: item.key,
      earnedAt: item.earnedAt,
      ruleVersion: 1,
      featuredPosition: slot,
    };
  });

  await tx
    .insert(schema.userBadges)
    .values(rowsToInsert)
    .onConflictDoNothing({
      target: [schema.userBadges.userId, schema.userBadges.badgeKey],
    });

  return unawarded.map((u) => u.key);
}

/**
 * Evaluates and awards milestone badges for a user.
 * Runs in a single transaction with race condition retry.
 * Never throws — catches errors and returns { newlyAwarded: [] }.
 * Does NOT emit notifications or create feed posts (deferred).
 */
export async function evaluateBadgesForUser(
  userId: string
): Promise<{ newlyAwarded: string[] }> {
  try {
    const configRes = await getCachedBadgesConfigSetting();
    if (!configRes.success || !configRes.value.enabled) {
      return { newlyAwarded: [] };
    }

    const stats = await getBadgeStats(userId);
    if (!stats || stats.isSuspended) {
      return { newlyAwarded: [] };
    }

    const qualifying = evaluateBadgeRules(stats, configRes.value);
    if (qualifying.length === 0) {
      return { newlyAwarded: [] };
    }

    // Attempt insertion in a transaction with 1 retry on concurrency / unique conflict
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const newlyAwarded = await db.transaction(async (tx) => {
          return await attemptAward(tx, userId, qualifying);
        });
        // Each badge pays coins once (ledger dedupe on the badge key).
        for (const key of newlyAwarded) {
          await awardBestEffort(userId, "badge_earned", `badge:${key}`);
        }
        return { newlyAwarded };
      } catch (err: unknown) {
        if (attempt === 0) {
          continue;
        }
        console.error(
          `[Badges] Concurrency or database error evaluating badges for user ${userId}:`,
          err
        );
        return { newlyAwarded: [] };
      }
    }

    return { newlyAwarded: [] };
  } catch (err: unknown) {
    console.error(
      `[Badges] Unexpected error evaluating badges for user ${userId}:`,
      err
    );
    return { newlyAwarded: [] };
  }
}
