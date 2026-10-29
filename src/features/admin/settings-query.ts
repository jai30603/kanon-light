import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { logger } from "@/lib/logger";

export interface AppSettingResult<T> {
  success: boolean;
  value: T;
  error?: string;
}

/**
 * Reads an app setting from public.app_settings.
 * Server-only helper (never exposed as a public server action RPC).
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
    logger.error("getAppSetting error for key ${key}", err);
    return { success: false, value: defaultValue, error: message };
  }
}
