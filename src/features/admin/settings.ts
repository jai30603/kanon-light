"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin, assertCanPerformAction } from "@/features/admin/auth";
import { revalidatePath } from "next/cache";

import { updateAppSettingSchema } from "@/lib/validation/settings";

export interface AppSettingResult<T> {
  success: boolean;
  value: T;
  error?: string;
}

/**
 * Reads an app setting from public.app_settings.
 * - If the row is missing, returns the provided default value with success: true.
 * - If the database query throws, surfaces the error with success: false.
 */
export async function getAppSetting<T>(
  key: string,
  defaultValue: T
): Promise<AppSettingResult<T>> {
  try {
    const [row] = await db
      .select({ value: schema.appSettings.value })
      .from(schema.appSettings)
      .where(eq(schema.appSettings.key, key))
      .limit(1);

    if (!row) {
      return { success: true, value: defaultValue };
    }

    return { success: true, value: row.value as T };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to read app setting";
    console.error(`getAppSetting error for key ${key}:`, err);
    return { success: false, value: defaultValue, error: message };
  }
}

/**
 * Updates an app setting (Admin only).
 * Validates against the known settings allowlist.
 */
export async function updateAppSettingAction(
  input: unknown
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return { success: false, error: "Authentication required." };
    }

    const canPerform = await assertCanPerformAction(session.user.id);
    if (!canPerform.allowed) {
      return { success: false, error: canPerform.error };
    }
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
    console.error("updateAppSettingAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Failed to update app setting",
    };
  }
}
