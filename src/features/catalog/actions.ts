"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { requireActiveUser } from "@/lib/auth/active-user";
import { revalidatePath } from "next/cache";
import { logger } from "@/lib/logger";
import {
  listTitlesWithTrailers,
  TrailersFilters,
  TrailersResult,
  assertWritableTitle,
} from "./queries";
import { toggleTitleFavoriteSchema, trailersFiltersSchema } from "./schemas";

export async function loadMoreTrailersAction(
  filters: TrailersFilters
): Promise<{ success: boolean; data?: TrailersResult; error?: string }> {
  try {
    const parseResult = trailersFiltersSchema.safeParse(filters);
    if (!parseResult.success) {
      return {
        success: false,
        error: "Invalid trailer filters.",
      };
    }
    const data = await listTitlesWithTrailers(parseResult.data);
    return { success: true, data };
  } catch (err) {
    logger.error("Failed to load more trailers", err);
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
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return {
        success: false,
        error: guard.error,
      };
    }

    const parseResult = toggleTitleFavoriteSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid title ID.",
      };
    }

    const { titleId } = parseResult.data;

    const [existing] = await db
      .select({ id: schema.titleFavorites.id })
      .from(schema.titleFavorites)
      .where(
        and(
          eq(schema.titleFavorites.titleId, titleId),
          eq(schema.titleFavorites.userId, guard.user.user.id)
        )
      )
      .limit(1);

    let isFavorite: boolean;
    let targetSlug: string | null = null;

    if (existing) {
      // Removals always succeed even for unpublishable titles
      await db
        .delete(schema.titleFavorites)
        .where(eq(schema.titleFavorites.id, existing.id));
      isFavorite = false;

      const [titleRow] = await db
        .select({ slug: schema.titles.slug })
        .from(schema.titles)
        .where(eq(schema.titles.id, titleId))
        .limit(1);
      targetSlug = titleRow?.slug ?? null;
    } else {
      // Adding a favorite requires the title to exist and be publishable (writable)
      const writable = await assertWritableTitle(titleId);
      if (!writable.ok) {
        return { success: false, error: writable.error };
      }
      targetSlug = writable.title.slug;

      await db
        .insert(schema.titleFavorites)
        .values({
          titleId,
          userId: guard.user.user.id,
        })
        .onConflictDoNothing();
      isFavorite = true;
    }

    if (targetSlug) {
      revalidatePath(`/title/${targetSlug}`);
    }
    return { success: true, data: { isFavorite } };
  } catch (err) {
    logger.error("toggleTitleFavoriteAction error", err);
    return { success: false, error: "Failed to update favorite status." };
  }
}
