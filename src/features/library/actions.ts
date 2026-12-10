"use server";

import {
  normalizeLibraryProgress,
  progressTotal,
} from "@/features/library/progress";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  setLibraryStatusSchema,
  removeFromLibrarySchema,
} from "@/lib/validation/ratings";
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

export async function setLibraryStatusAction(
  input: unknown
): Promise<ActionResponse<{ status: string; progress?: number | null }>> {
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

    const parseResult = setLibraryStatusSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid library data",
      };
    }

    const { titleId, status } = parseResult.data;

    // Rate limit: 300 library actions / hour per user (each +/- episode
    // click is one action, so 60 ran out while catching up on a show).
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:library`,
      maxAttempts: 300,
      windowMs: 60 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error:
          "Rate limit exceeded. Please wait a moment before updating again.",
      };
    }

    // Verify title exists and is writable (publishable)
    const writable = await assertWritableTitle(titleId);
    if (!writable.ok) {
      return { success: false, error: writable.error };
    }

    // Completed fills the count; progress never goes past a known total.
    const progress = normalizeLibraryProgress({
      status,
      progress: parseResult.data.progress,
      total: progressTotal({
        type: writable.title.type ?? "",
        episodes: writable.title.episodes,
        chapters: writable.title.chapters,
      }),
    });

    // Upsert library entry
    await db
      .insert(schema.libraryEntries)
      .values({
        userId: session.user.id,
        titleId,
        status,
        progress,
      })
      .onConflictDoUpdate({
        target: [schema.libraryEntries.userId, schema.libraryEntries.titleId],
        set: {
          status,
          progress,
          updatedAt: new Date(),
        },
      });

    revalidatePath(`/library`);
    revalidatePath(`/title/[slug]`, "page");
    revalidatePath(`/u/${session.profile.username}`, "page");

    return { success: true, data: { status, progress } };
  } catch (error) {
    logger.error("setLibraryStatusAction error", error);
    return { success: false, error: "Failed to update library entry." };
  }
}

export async function removeFromLibraryAction(
  input: unknown
): Promise<ActionResponse<{ removed: boolean }>> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }
    const session = guard.user;

    const parseResult = removeFromLibrarySchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input",
      };
    }

    const { titleId } = parseResult.data;

    await db
      .delete(schema.libraryEntries)
      .where(
        and(
          eq(schema.libraryEntries.userId, session.user.id),
          eq(schema.libraryEntries.titleId, titleId)
        )
      );

    revalidatePath(`/library`);
    revalidatePath(`/title/[slug]`, "page");
    revalidatePath(`/u/${session.profile.username}`, "page");

    return { success: true, data: { removed: true } };
  } catch (error) {
    logger.error("removeFromLibraryAction error", error);
    return { success: false, error: "Failed to remove item from library." };
  }
}
