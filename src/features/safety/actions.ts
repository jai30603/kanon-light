"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isAdmin } from "@/features/admin/auth";
import { isPlatformFeatureOn } from "@/features/platform/config";
import { queryRows } from "@/features/platform/run";
import { writeAuditLog } from "@/features/platform/audit";
import {
  FEATURE_OFF_ERROR,
  GENERIC_ERROR,
  RATE_LIMIT_ERROR,
  type PlatformActionResponse,
} from "@/features/platform/action-types";
import { buildOwnAppealStateQuery, buildResolveAppealQuery } from "./sql";
import { sql } from "drizzle-orm";

const appealSchema = z.object({
  body: z
    .string()
    .trim()
    .min(20, "Please explain in at least 20 characters.")
    .max(1000, "Keep it under 1000 characters."),
});

const resolveSchema = z.object({
  appealId: z.string().uuid(),
  decision: z.enum(["upheld", "lifted"]),
});

/**
 * A suspended member asks for a review of their open suspension. One appeal
 * per suspension; allowed while suspended (allowlisted action).
 */
export async function submitAppealAction(input: {
  body: string;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser({
    allowlistedAction: "appeal_suspension",
  });
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  if (!(await isPlatformFeatureOn("appeals"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const parsed = appealSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid appeal.",
      code: "invalid",
    };
  }

  const limit = await checkRateLimit({
    key: `user:${userId}:appeal`,
    maxAttempts: 5,
    windowMs: 24 * 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  try {
    const [state] = await queryRows<{
      suspension_id: string;
      appeal_id: string | null;
    }>(buildOwnAppealStateQuery(userId));
    if (!state) return { success: false, error: "There is nothing to appeal." };
    if (state.appeal_id) {
      return { success: false, error: "You have already appealed this." };
    }
    const inserted = await queryRows<{ id: string }>(sql`
      INSERT INTO suspension_appeals (suspension_id, user_id, body)
      VALUES (${state.suspension_id}::uuid, ${userId}::uuid, ${parsed.data.body})
      ON CONFLICT DO NOTHING
      RETURNING id
    `);
    if (inserted.length === 0) {
      return { success: false, error: "You have already appealed this." };
    }
    revalidatePath("/suspended");
    revalidatePath("/admin/safety");
    return { success: true };
  } catch (err) {
    logger.error("submitAppealAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Admin decision on a pending appeal: keep the suspension, or lift it. */
export async function resolveAppealAction(input: {
  appealId: string;
  decision: "upheld" | "lifted";
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const adminId = guard.user.user.id;
  if (!(await isAdmin(adminId)))
    return { success: false, error: "Admins only." };

  const parsed = resolveSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Invalid input.", code: "invalid" };
  const { appealId, decision } = parsed.data;

  try {
    const [row] = await queryRows<{ id: string; username: string }>(
      buildResolveAppealQuery(appealId, adminId, decision)
    );
    if (!row)
      return { success: false, error: "This appeal was already decided." };
    await writeAuditLog({
      adminId,
      action: decision === "lifted" ? "appeal_lifted" : "appeal_upheld",
      targetType: "appeal",
      targetId: appealId,
      details: { username: row.username },
    });
    revalidatePath("/admin/safety");
    revalidatePath("/admin/users");
    revalidatePath(`/u/${row.username}`);
    return { success: true };
  } catch (err) {
    logger.error("resolveAppealAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
