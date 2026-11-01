import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { logger } from "@/lib/logger";
import { unstable_cache } from "next/cache";

export interface AppSettingResult<T> {
  success: boolean;
  value: T;
  error?: string;
}

export const SEO_INDEXING_CACHE_TAG = "app-setting-seo-indexing";

/**
 * Direct un-cached query for an app setting from public.app_settings.
 */
async function queryAppSettingDirect<T>(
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
    logger.error(`getAppSetting error for key ${key}`, err);
    return { success: false, value: defaultValue, error: message };
  }
}

/**
 * Cached getter for SEO indexing master switch.
 * Wrapped with unstable_cache (60s revalidate, tagged with 'app-setting-seo-indexing').
 * Prevents redundant database queries during bot sweeps and heavy page views.
 */
const getCachedSeoIndexingInternal = unstable_cache(
  async () => {
    return queryAppSettingDirect<{ enabled: boolean }>("seo_indexing_enabled", {
      enabled: false,
    });
  },
  ["seo_indexing_enabled_setting"],
  {
    revalidate: 60,
    tags: [SEO_INDEXING_CACHE_TAG],
  }
);

/**
 * Safe accessor for the cached SEO indexing master switch.
 * Falls back to direct query in test or non-cache environments.
 */
export async function getCachedSeoIndexingSetting(): Promise<
  AppSettingResult<{ enabled: boolean }>
> {
  if (process.env.NODE_ENV === "test") {
    return queryAppSettingDirect<{ enabled: boolean }>("seo_indexing_enabled", {
      enabled: false,
    });
  }
  try {
    return await getCachedSeoIndexingInternal();
  } catch {
    return queryAppSettingDirect<{ enabled: boolean }>("seo_indexing_enabled", {
      enabled: false,
    });
  }
}

/**
 * Reads an app setting from public.app_settings.
 * Server-only helper (never exposed as a public server action RPC).
 * - For 'seo_indexing_enabled', delegates to the cached reader.
 * - If the row is missing, returns the provided default value with success: true.
 * - If the database query throws, surfaces the error with success: false.
 */
export async function getAppSetting<T>(
  key: string,
  defaultValue: T
): Promise<AppSettingResult<T>> {
  if (key === "seo_indexing_enabled") {
    return (await getCachedSeoIndexingSetting()) as AppSettingResult<T>;
  }
  return queryAppSettingDirect<T>(key, defaultValue);
}
