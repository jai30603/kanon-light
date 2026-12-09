"use server";

import { revalidatePath } from "next/cache";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isPlatformFeatureOn } from "@/features/platform/config";
import {
  FEATURE_OFF_ERROR,
  GENERIC_ERROR,
  RATE_LIMIT_ERROR,
  type PlatformActionResponse,
} from "@/features/platform/action-types";

/** Marks the welcome quiz as finished so the home banner stops showing. */
export async function completeOnboardingAction(): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  if (!(await isPlatformFeatureOn("onboarding"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const limit = await checkRateLimit({
    key: `user:${userId}:onboarding`,
    maxAttempts: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success) {
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };
  }

  try {
    await db
      .insert(schema.profileExtras)
      .values({ userId, onboardedAt: new Date() })
      .onConflictDoUpdate({
        target: schema.profileExtras.userId,
        set: {
          onboardedAt: sql`coalesce(${schema.profileExtras.onboardedAt}, now())`,
          updatedAt: new Date(),
        },
      });
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    logger.error("completeOnboardingAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
