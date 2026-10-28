"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/get-user";
import { assertCanPerformAction } from "@/features/admin/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  listTitlesWithTrailers,
  TrailersFilters,
  TrailersResult,
} from "./queries";

export const toggleTitleFavoriteSchema = z.object({
  titleId: z.string().uuid(),
});

export async function loadMoreTrailersAction(
  filters: TrailersFilters
): Promise<{ success: boolean; data?: TrailersResult; error?: string }> {
  try {
    const data = await listTitlesWithTrailers(filters);
    return { success: true, data };
  } catch (err) {
    console.error("Failed to load more trailers:", err);
    return { success: false, error: "Failed to load trailers." };
  }
}

/**
 * Toggles a user's favorite status for a given title.
 * Enforces authentication and suspension checks.
 */
export async function toggleTitleFavoriteAction(input: unknown): Promise<{
  success: boolean;
  data?: { isFavorite: boolean };
  error?: string;
}> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required to favorite titles.",
      };
    }

    const canPerform = await assertCanPerformAction(session.user.id);
    if (!canPerform.allowed) {
      return { success: false, error: canPerform.error };
    }

    const parseResult = toggleTitleFavoriteSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid title ID.",
      };
    }

    const { titleId } = parseResult.data;

    // Verify title exists
    const [titleRow] = await db
      .select({ id: schema.titles.id, slug: schema.titles.slug })
      .from(schema.titles)
      .where(eq(schema.titles.id, titleId))
      .limit(1);

    if (!titleRow) {
      return { success: false, error: "Title not found." };
    }

    const [existing] = await db
      .select({ id: schema.titleFavorites.id })
      .from(schema.titleFavorites)
      .where(
        and(
          eq(schema.titleFavorites.titleId, titleId),
          eq(schema.titleFavorites.userId, session.user.id)
        )
      )
      .limit(1);

    let isFavorite: boolean;
    if (existing) {
      await db
        .delete(schema.titleFavorites)
        .where(eq(schema.titleFavorites.id, existing.id));
      isFavorite = false;
    } else {
      await db
        .insert(schema.titleFavorites)
        .values({
          titleId,
          userId: session.user.id,
        })
        .onConflictDoNothing();
      isFavorite = true;
    }

    revalidatePath(`/title/${titleRow.slug}`);
    return { success: true, data: { isFavorite } };
  } catch (err) {
    console.error("toggleTitleFavoriteAction error:", err);
    return { success: false, error: "Failed to update favorite status." };
  }
}
