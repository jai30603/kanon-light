"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isAdmin } from "@/features/admin/auth";
import { assertWritableTitle } from "@/features/catalog/queries";
import { isPlatformFeatureOn } from "@/features/platform/config";
import { writeAuditLog } from "@/features/platform/audit";
import { checkUserText, postingLimit } from "@/features/safety/guard";
import {
  FEATURE_OFF_ERROR,
  GENERIC_ERROR,
  RATE_LIMIT_ERROR,
  type PlatformActionResponse,
} from "@/features/platform/action-types";
import { VIBE_HOURS } from "./moods";
import { removeVibeSchema, setVibeSchema, type SetVibeInput } from "./schemas";

const VIBE_PATH = "/kanongram/vibe";

/** Sets (or replaces) the viewer's vibe for the next few hours. */
export async function setVibeAction(
  input: SetVibeInput
): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  if (!(await isPlatformFeatureOn("vibe"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const parsed = setVibeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid vibe.",
      code: "invalid",
    };
  }
  const { mood, note, titleId, areaLabel } = parsed.data;

  const filtered = await checkUserText(note, areaLabel);
  if (filtered) return { success: false, error: filtered, code: "invalid" };

  const limit = await checkRateLimit({
    key: `user:${userId}:vibe`,
    maxAttempts: await postingLimit(userId, 20),
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  if (titleId) {
    const writable = await assertWritableTitle(titleId);
    if (!writable.ok) return { success: false, error: writable.error };
  }

  try {
    const expiresAt = sql`now() + (${VIBE_HOURS} * interval '1 hour')`;
    await db
      .insert(schema.vibes)
      .values({
        userId,
        mood,
        note: note ?? null,
        titleId: titleId ?? null,
        areaLabel: areaLabel ?? null,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: schema.vibes.userId,
        set: {
          mood,
          note: note ?? null,
          titleId: titleId ?? null,
          areaLabel: areaLabel ?? null,
          createdAt: sql`now()`,
          expiresAt,
        },
      });
    revalidatePath(VIBE_PATH);
    return { success: true };
  } catch (err) {
    logger.error("setVibeAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Clears the viewer's own vibe. Allowed while suspended (it only removes). */
export async function clearVibeAction(): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser({ allowlistedAction: "delete_post" });
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  try {
    await db
      .delete(schema.vibes)
      .where(eq(schema.vibes.userId, guard.user.user.id));
    revalidatePath(VIBE_PATH);
    return { success: true };
  } catch (err) {
    logger.error("clearVibeAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Admin only: removes someone's vibe (audited). */
export async function adminRemoveVibeAction(input: {
  userId: string;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const adminId = guard.user.user.id;
  if (!(await isAdmin(adminId))) {
    return { success: false, error: "Admins only." };
  }
  const parsed = removeVibeSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Invalid vibe.", code: "invalid" };
  try {
    const removed = await db
      .delete(schema.vibes)
      .where(eq(schema.vibes.userId, parsed.data.userId))
      .returning({ note: schema.vibes.note, mood: schema.vibes.mood });
    if (removed.length > 0) {
      await writeAuditLog({
        adminId,
        action: "remove_vibe",
        targetType: "vibe",
        targetId: parsed.data.userId,
        details: { mood: removed[0].mood, note: removed[0].note },
      });
    }
    revalidatePath(VIBE_PATH);
    return { success: true };
  } catch (err) {
    logger.error("adminRemoveVibeAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
