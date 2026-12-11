"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import {
  assertWritableTitle,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";
import { isPlatformFeatureOn } from "@/features/platform/config";
import { queryRows } from "@/features/platform/run";
import { postingLimit } from "@/features/safety/guard";
import {
  FEATURE_OFF_ERROR,
  GENERIC_ERROR,
  RATE_LIMIT_ERROR,
  type PlatformActionResponse,
} from "@/features/platform/action-types";
import { buildToggleInterestQuery } from "./sql";

const toggleSchema = z.object({ titleId: z.string().uuid() });

/**
 * Adds or removes the viewer's fire on an upcoming title. Titles that have
 * come out (or are hidden) are refused with the same "Title not found." error.
 */
export async function toggleTitleInterestAction(input: {
  titleId: string;
}): Promise<PlatformActionResponse<{ interested: boolean; total: number }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  if (!(await isPlatformFeatureOn("interestFire"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }

  const parsed = toggleSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Title not found.", code: "invalid" };

  const limit = await checkRateLimit({
    key: `user:${userId}:title_interest`,
    maxAttempts: await postingLimit(userId, 120),
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  const writable = await assertWritableTitle(parsed.data.titleId);
  if (!writable.ok) return { success: false, error: writable.error };

  try {
    const [row] = await queryRows<{
      found: boolean;
      interested: boolean;
      total: number;
    }>(
      buildToggleInterestQuery({
        userId,
        titleId: parsed.data.titleId,
        isDevMode: isDevUnpublishedMode(),
      })
    );
    if (!row?.found) return { success: false, error: "Title not found." };
    revalidatePath("/");
    return {
      success: true,
      data: { interested: row.interested, total: Number(row.total) },
    };
  } catch (err) {
    logger.error("toggleTitleInterestAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
