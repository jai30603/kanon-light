"use server";

import { awardBestEffort } from "@/features/economy/award";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { rateTitleSchema, removeRatingSchema } from "@/lib/validation/ratings";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { logger } from "@/lib/logger";
import { assertWritableTitle } from "@/features/catalog/queries";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
}

export async function rateTitleAction(
  input: unknown
): Promise<ActionResponse<{ verdict: number }>> {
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

    const parseResult = rateTitleSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid rating data",
      };
    }

    const { titleId, verdict } = parseResult.data;

    // Rate limit: 60 rating actions / hour per user
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:ratings`,
      maxAttempts: 60,
      windowMs: 60 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error: "Rate limit exceeded. Please wait a moment before rating again.",
      };
    }

    // Verify title exists and is writable (publishable)
    const writable = await assertWritableTitle(titleId);
    if (!writable.ok) {
      return { success: false, error: writable.error };
    }

    // Upsert rating in PostgreSQL (titles_verdict_summary updated automatically via DB trigger)
    await db
      .insert(schema.ratings)
      .values({
        userId: session.user.id,
        titleId,
        verdict,
      })
      .onConflictDoUpdate({
        target: [schema.ratings.userId, schema.ratings.titleId],
        set: {
          verdict,
          updatedAt: new Date(),
        },
      });

    // First rating of a title pays once (ledger dedupe on the title id).
    await awardBestEffort(session.user.id, "rate_title", `title:${titleId}`);

    // Revalidate relevant pages
    revalidatePath(`/title/[slug]`, "page");
    revalidatePath(`/u/${session.profile.username}`, "page");

    return { success: true, data: { verdict } };
  } catch (error) {
    logger.error("rateTitleAction error", error);
    return {
      success: false,
      error: "Failed to submit rating. Please try again.",
    };
  }
}

export async function removeRatingAction(
  input: unknown
): Promise<ActionResponse<{ removed: boolean }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }
    const session = guard.user;

    const parseResult = removeRatingSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input",
      };
    }

    const { titleId } = parseResult.data;

    // Delete rating (leaves denormalized review verdict untouched)
    await db
      .delete(schema.ratings)
      .where(
        and(
          eq(schema.ratings.userId, session.user.id),
          eq(schema.ratings.titleId, titleId)
        )
      );

    revalidatePath(`/title/[slug]`, "page");
    revalidatePath(`/u/${session.profile.username}`, "page");

    return { success: true, data: { removed: true } };
  } catch (error) {
    logger.error("removeRatingAction error", error);
    return { success: false, error: "Failed to remove rating." };
  }
}
