"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isAdmin } from "@/features/admin/auth";
import { isPlatformFeatureOn } from "@/features/platform/config";
import { writeAuditLog } from "@/features/platform/audit";
import {
  FEATURE_OFF_ERROR,
  GENERIC_ERROR,
  RATE_LIMIT_ERROR,
  type PlatformActionResponse,
} from "@/features/platform/action-types";

/** Turns the viewer's spoiler shield on or off. */
export async function setSpoilerShieldAction(input: {
  enabled: boolean;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  if (!(await isPlatformFeatureOn("spoilerShield"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const parsed = z.object({ enabled: z.boolean() }).safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Invalid setting.", code: "invalid" };

  const limit = await checkRateLimit({
    key: `user:${userId}:spoiler_shield`,
    maxAttempts: 30,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  try {
    await db
      .insert(schema.profileExtras)
      .values({ userId, spoilerShield: parsed.data.enabled })
      .onConflictDoUpdate({
        target: schema.profileExtras.userId,
        set: { spoilerShield: parsed.data.enabled, updatedAt: sql`now()` },
      });
    revalidatePath("/settings");
    return { success: true };
  } catch (err) {
    logger.error("setSpoilerShieldAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Admin only: grants or removes the Trusted critic label. Audited. */
export async function adminSetTrustedCriticAction(input: {
  userId: string;
  trusted: boolean;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const adminId = guard.user.user.id;
  if (!(await isAdmin(adminId)))
    return { success: false, error: "Admins only." };
  const parsed = z
    .object({ userId: z.string().uuid(), trusted: z.boolean() })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Invalid member.", code: "invalid" };

  try {
    const [target] = await db
      .select({ id: schema.profiles.id, username: schema.profiles.username })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, parsed.data.userId))
      .limit(1);
    if (!target) return { success: false, error: "Member not found." };
    await db
      .insert(schema.profileExtras)
      .values({ userId: target.id, isTrustedCritic: parsed.data.trusted })
      .onConflictDoUpdate({
        target: schema.profileExtras.userId,
        set: { isTrustedCritic: parsed.data.trusted, updatedAt: sql`now()` },
      });
    await writeAuditLog({
      adminId,
      action: parsed.data.trusted
        ? "grant_trusted_critic"
        : "remove_trusted_critic",
      targetType: "user",
      targetId: target.id,
      details: { username: target.username },
    });
    revalidatePath("/admin/users");
    revalidatePath(`/u/${target.username}`);
    return { success: true };
  } catch (err) {
    logger.error("adminSetTrustedCriticAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
