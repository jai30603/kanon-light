"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { requireAdmin } from "@/features/admin/auth";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logger } from "@/lib/logger";
import {
  computeTasteValidation,
  type TasteValidationResult,
  type TastePairSample,
  type UserRating,
} from "./validation";

const updateTasteOptOutSchema = z.object({
  optOut: z.boolean(),
});

export type UpdateTasteOptOutInput = z.infer<typeof updateTasteOptOutSchema>;

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
}

/**
 * Updates the current user's Taste Circle opt-out preference.
 * When optOut = true, the user is excluded from Taste Circle matching.
 */
export async function updateTasteOptOutAction(
  input: unknown
): Promise<ActionResponse<{ optOut: boolean }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return {
        success: false,
        error: guard.error,
        code: guard.code,
      };
    }
    const session = guard.user;

    const parsed = updateTasteOptOutSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid input",
      };
    }

    const { optOut } = parsed.data;

    await db
      .update(schema.profiles)
      .set({
        tasteCircleOptOut: optOut,
        updatedAt: new Date(),
      })
      .where(eq(schema.profiles.id, session.user.id));

    revalidatePath("/settings");
    revalidatePath("/taste");

    return {
      success: true,
      data: { optOut },
    };
  } catch (error) {
    logger.error("updateTasteOptOutAction error:", error);
    return {
      success: false,
      error: "Failed to update Taste Circle privacy setting",
    };
  }
}

const updateTasteMatchNotificationsSchema = z.object({
  enabled: z.boolean(),
});

export type UpdateTasteMatchNotificationsInput = z.infer<
  typeof updateTasteMatchNotificationsSchema
>;

/**
 * Updates the current user's Taste Circle match notification preference.
 * When enabled = true, the user may receive notifications about new qualifying matches.
 */
export async function updateTasteMatchNotificationsAction(
  input: unknown
): Promise<ActionResponse<{ enabled: boolean }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return {
        success: false,
        error: guard.error,
        code: guard.code,
      };
    }
    const session = guard.user;

    const parsed = updateTasteMatchNotificationsSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid input",
      };
    }

    const { enabled } = parsed.data;

    await db
      .update(schema.profiles)
      .set({
        tasteMatchNotifications: enabled,
        updatedAt: new Date(),
      })
      .where(eq(schema.profiles.id, session.user.id));

    revalidatePath("/settings");

    return {
      success: true,
      data: { enabled },
    };
  } catch (error) {
    logger.error("updateTasteMatchNotificationsAction error:", error);
    return {
      success: false,
      error: "Failed to update match notification setting",
    };
  }
}

let lastValidationRunTimestamp = 0;
const VALIDATION_COOLDOWN_MS = 60 * 1000;

/**
 * Runs statistical validation comparing real user pairs against a randomized baseline.
 * Restricted to administrators with a 60-second in-memory rate limit.
 * Returns privacy-safe aggregate statistics only (zero usernames, user IDs, or titles).
 */
export async function runTasteValidationAction(): Promise<
  ActionResponse<TasteValidationResult>
> {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) {
      return {
        success: false,
        error: guard.error,
        code: "unauthenticated",
      };
    }

    const now = Date.now();
    if (now - lastValidationRunTimestamp < VALIDATION_COOLDOWN_MS) {
      const remainingSeconds = Math.ceil(
        (VALIDATION_COOLDOWN_MS - (now - lastValidationRunTimestamp)) / 1000
      );
      return {
        success: false,
        error: `Validation was run recently. Please wait ${remainingSeconds}s before running again.`,
      };
    }

    const configRes = await getCachedTasteCircleConfigSetting();
    const config = configRes.value;

    const devMode = isDevUnpublishedMode();
    const publishableSql = devMode ? sql`true` : sql`t.is_publishable = true`;

    // 1. Check eligible users with >= 10 ratings
    const countRes = await db.execute<{ count: number }>(sql`
      WITH user_counts AS (
        SELECT r.user_id
        FROM ratings r
        INNER JOIN titles t ON t.id = r.title_id
        INNER JOIN profiles p ON p.id = r.user_id
        WHERE (${publishableSql})
          AND p.is_suspended = false
          AND p.is_private = false
          AND p.taste_circle_opt_out = false
        GROUP BY r.user_id
        HAVING count(*) >= 10
      )
      SELECT count(*)::int AS count FROM user_counts;
    `);

    const countRows = Array.isArray(countRes)
      ? (countRes as Array<{ count: number }>)
      : ((countRes as { rows?: Array<{ count: number }> }).rows ?? []);
    const usersWithTenRatingsCount = Number(countRows[0]?.count) || 0;

    // Fast return if fewer than 50 eligible users have 10+ ratings
    if (usersWithTenRatingsCount < 50) {
      lastValidationRunTimestamp = now;
      return {
        success: true,
        data: {
          status: "not_enough_data",
          reason: `Fewer than 50 eligible users have 10+ ratings (${usersWithTenRatingsCount} found, 50 required).`,
          usersWithTenRatingsCount,
          qualifyingPairsCount: 0,
        },
      };
    }

    // 2. Sample at most 500 qualifying pairs
    const pairsRes = await db.execute<{
      user_a_id: string;
      user_b_id: string;
      shared_count: number;
    }>(sql`
      SELECT 
        r1.user_id AS user_a_id,
        r2.user_id AS user_b_id,
        count(*)::int AS shared_count
      FROM ratings r1
      INNER JOIN ratings r2 ON r1.title_id = r2.title_id AND r1.user_id < r2.user_id
      INNER JOIN titles t ON t.id = r1.title_id
      INNER JOIN profiles p1 ON p1.id = r1.user_id
      INNER JOIN profiles p2 ON p2.id = r2.user_id
      WHERE (${publishableSql})
        AND p1.is_suspended = false AND p1.is_private = false AND p1.taste_circle_opt_out = false
        AND p2.is_suspended = false AND p2.is_private = false AND p2.taste_circle_opt_out = false
      GROUP BY r1.user_id, r2.user_id
      HAVING count(*) >= ${config.minShared}
      ORDER BY random()
      LIMIT 500;
    `);

    const pairRows = Array.isArray(pairsRes)
      ? (pairsRes as Array<{
          user_a_id: string;
          user_b_id: string;
          shared_count: number;
        }>)
      : ((
          pairsRes as {
            rows?: Array<{
              user_a_id: string;
              user_b_id: string;
              shared_count: number;
            }>;
          }
        ).rows ?? []);

    if (pairRows.length < 200) {
      lastValidationRunTimestamp = now;
      return {
        success: true,
        data: {
          status: "not_enough_data",
          reason: `Fewer than 200 qualifying shared pairs available (${pairRows.length} found, 200 required).`,
          usersWithTenRatingsCount,
          qualifyingPairsCount: pairRows.length,
        },
      };
    }

    // 3. Fetch ratings for sampled users
    const userIds = new Set<string>();
    for (const p of pairRows) {
      userIds.add(p.user_a_id);
      userIds.add(p.user_b_id);
    }

    const userIdsArray = Array.from(userIds);
    const ratingsRes = await db.execute<{
      user_id: string;
      title_id: string;
      verdict: number;
    }>(sql`
      SELECT r.user_id, r.title_id, r.verdict
      FROM ratings r
      INNER JOIN titles t ON t.id = r.title_id
      WHERE (${publishableSql})
        AND r.user_id IN (${sql.join(
          userIdsArray.map((id) => sql`${id}`),
          sql`, `
        )});
    `);

    const ratingRows = Array.isArray(ratingsRes)
      ? (ratingsRes as Array<{
          user_id: string;
          title_id: string;
          verdict: number;
        }>)
      : ((
          ratingsRes as {
            rows?: Array<{
              user_id: string;
              title_id: string;
              verdict: number;
            }>;
          }
        ).rows ?? []);

    const ratingsByUser = new Map<string, UserRating[]>();
    for (const r of ratingRows) {
      let list = ratingsByUser.get(r.user_id);
      if (!list) {
        list = [];
        ratingsByUser.set(r.user_id, list);
      }
      list.push({ titleId: r.title_id, verdict: r.verdict });
    }

    const samples: TastePairSample[] = pairRows.map((p) => ({
      userAId: p.user_a_id,
      userBId: p.user_b_id,
      ratingsA: ratingsByUser.get(p.user_a_id) || [],
      ratingsB: ratingsByUser.get(p.user_b_id) || [],
    }));

    const result = computeTasteValidation(samples, usersWithTenRatingsCount, {
      minShared: config.minShared,
      minMatchPercent: config.minMatchPercent,
    });

    lastValidationRunTimestamp = now;

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    logger.error("runTasteValidationAction error:", error);
    return {
      success: false,
      error: "Failed to run taste validation",
    };
  }
}
