"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { isAdmin } from "@/features/admin/auth";
import { revalidatePath } from "next/cache";

import { updateAppSettingSchema } from "@/lib/validation/settings";
import { logger } from "@/lib/logger";

/**
 * Updates an app setting (Admin only).
 * Validates against the known settings allowlist.
 */
export async function updateAppSettingAction(
  input: unknown
): Promise<{ success: boolean; error?: string }> {
  try {
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }
    const session = guard.user;

    const callerIsAdmin = await isAdmin(session.user.id);
    if (!callerIsAdmin) {
      return { success: false, error: "Admin access required." };
    }

    const parseResult = updateAppSettingSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid setting input.",
      };
    }

    const { key, value } = parseResult.data;

    await db
      .insert(schema.appSettings)
      .values({
        key,
        value,
        updatedBy: session.user.id,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.appSettings.key,
        set: {
          value,
          updatedBy: session.user.id,
          updatedAt: new Date(),
        },
      });

    revalidatePath("/admin");
    return { success: true };
  } catch (err) {
    logger.error("updateAppSettingAction error", err);
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Failed to update app setting",
    };
  }
}
