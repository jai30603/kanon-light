"use server";

import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { getCachedBadgesConfigSetting } from "@/features/admin/settings-query";
import { BADGE_KEYS, type BadgeKey } from "./definitions";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
}

const setFeaturedBadgesSchema = z.object({
  badgeKeys: z
    .array(z.enum(BADGE_KEYS as [BadgeKey, ...BadgeKey[]]))
    .max(3, "You can feature at most 3 badges")
    .refine(
      (keys) => new Set(keys).size === keys.length,
      "Duplicate badge keys are not allowed"
    ),
});

/**
 * Reorders or sets a user's featured badges (0..3 badges).
 * Enforces authentication, rate limits, badge enablement, and caller ownership.
 * Runs in a single transaction clearing positions first to avoid partial-index collisions.
 */
export async function setFeaturedBadgesAction(
  input: unknown
): Promise<ActionResponse<{ featuredKeys: BadgeKey[] }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }
    const session = guard.user;

    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:badges:set-featured`,
      maxAttempts: 30,
      windowMs: 60 * 60 * 1000,
    });
    if (!rateLimit.success) {
      return {
        success: false,
        error: "Too many requests. Please try again later.",
      };
    }

    const parseResult = setFeaturedBadgesSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error:
          parseResult.error.issues[0]?.message || "Invalid badge selection",
      };
    }
    const { badgeKeys } = parseResult.data;

    const configRes = await getCachedBadgesConfigSetting();
    if (!configRes.success || !configRes.value.enabled) {
      return { success: false, error: "Badges are currently disabled" };
    }
    const disabledSet = new Set<string>(configRes.value.disabledKeys);
    for (const key of badgeKeys) {
      if (disabledSet.has(key)) {
        return {
          success: false,
          error: `Badge '${key}' is disabled and cannot be featured`,
        };
      }
    }

    // Verify all requested keys are already earned by the caller
    const earnedRows = await db
      .select({ badgeKey: schema.userBadges.badgeKey })
      .from(schema.userBadges)
      .where(eq(schema.userBadges.userId, session.user.id));
    const earnedSet = new Set(earnedRows.map((r) => r.badgeKey));

    for (const key of badgeKeys) {
      if (!earnedSet.has(key)) {
        return {
          success: false,
          error: `Badge '${key}' has not been earned yet`,
        };
      }
    }

    // Execute in one transaction: clear existing featured positions for caller, then set 1..n
    await db.transaction(async (tx) => {
      await tx
        .update(schema.userBadges)
        .set({ featuredPosition: null })
        .where(eq(schema.userBadges.userId, session.user.id));

      for (let i = 0; i < badgeKeys.length; i++) {
        await tx
          .update(schema.userBadges)
          .set({ featuredPosition: i + 1 })
          .where(
            and(
              eq(schema.userBadges.userId, session.user.id),
              eq(schema.userBadges.badgeKey, badgeKeys[i])
            )
          );
      }
    });

    revalidatePath("/badges");
    if (session.profile?.username) {
      revalidatePath(`/u/${session.profile.username}`);
    }

    return { success: true, data: { featuredKeys: badgeKeys } };
  } catch (err: unknown) {
    console.error("[Badges] Error updating featured badges:", err);
    return {
      success: false,
      error: "Failed to update featured badges. Please try again.",
    };
  }
}
