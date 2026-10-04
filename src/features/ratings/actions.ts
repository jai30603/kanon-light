"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { rateTitleSchema, removeRatingSchema } from "@/lib/validation/ratings";
import { assertCanPerformAction } from "@/features/admin/auth";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export async function rateTitleAction(
  input: unknown
): Promise<ActionResponse<{ verdict: number }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required to rate titles.",
      };
    }

    const canPerform = await assertCanPerformAction(session.user.id);
    if (!canPerform.allowed) {
      return { success: false, error: canPerform.error };
    }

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

    // Revalidate relevant pages
    revalidatePath(`/title/[slug]`, "page");
    revalidatePath(`/u/${session.profile.username}`, "page");

    return { success: true, data: { verdict } };
  } catch (error) {
    console.error("rateTitleAction error:", error);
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
    const session = await getCurrentUser();
    if (!session) {
      return { success: false, error: "Authentication required." };
    }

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
    console.error("removeRatingAction error:", error);
    return { success: false, error: "Failed to remove rating." };
  }
}
