"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-user";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  setLibraryStatusSchema,
  removeFromLibrarySchema,
} from "@/lib/validation/ratings";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export async function setLibraryStatusAction(
  input: unknown
): Promise<ActionResponse<{ status: string; progress?: number | null }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required to update library status.",
      };
    }

    const parseResult = setLibraryStatusSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid library data",
      };
    }

    const { titleId, status, progress } = parseResult.data;

    // Rate limit: 60 library actions / hour per user
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:library`,
      maxAttempts: 60,
      windowMs: 60 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error:
          "Rate limit exceeded. Please wait a moment before updating again.",
      };
    }

    // Upsert library entry
    await db
      .insert(schema.libraryEntries)
      .values({
        userId: session.user.id,
        titleId,
        status,
        progress: progress ?? null,
      })
      .onConflictDoUpdate({
        target: [schema.libraryEntries.userId, schema.libraryEntries.titleId],
        set: {
          status,
          progress: progress ?? null,
          updatedAt: new Date(),
        },
      });

    revalidatePath(`/library`);
    revalidatePath(`/title/[slug]`, "page");
    revalidatePath(`/u/${session.profile.username}`, "page");

    return { success: true, data: { status, progress } };
  } catch (error) {
    console.error("setLibraryStatusAction error:", error);
    return { success: false, error: "Failed to update library entry." };
  }
}

export async function removeFromLibraryAction(
  input: unknown
): Promise<ActionResponse<{ removed: boolean }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return { success: false, error: "Authentication required." };
    }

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
    console.error("removeFromLibraryAction error:", error);
    return { success: false, error: "Failed to remove item from library." };
  }
}
