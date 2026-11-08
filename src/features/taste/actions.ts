"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logger } from "@/lib/logger";

const updateTasteOptOutSchema = z.object({
  optOut: z.boolean(),
});

export type UpdateTasteOptOutInput = z.infer<typeof updateTasteOptOutSchema>;

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
}

/**
 * Updates the current user's Taste Circle opt-out preference.
 * When optOut = true, the user is excluded from Taste Circle matching.
 */
export async function updateTasteOptOutAction(
  input: unknown
): Promise<ActionResponse<{ optOut: boolean }>> {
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

    const parsed = updateTasteOptOutSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid input",
      };
    }

    const { optOut } = parsed.data;

    await db
      .update(schema.profiles)
      .set({
        tasteCircleOptOut: optOut,
        updatedAt: new Date(),
      })
      .where(eq(schema.profiles.id, session.user.id));

    revalidatePath("/settings");
    revalidatePath("/taste");

    return {
      success: true,
      data: { optOut },
    };
  } catch (error) {
    logger.error("updateTasteOptOutAction error:", error);
    return {
      success: false,
      error: "Failed to update Taste Circle privacy setting",
    };
  }
}
