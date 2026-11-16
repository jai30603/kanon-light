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
export const PERMALINK_PAGES_CACHE_TAG = "app-setting-permalink-pages";
export const TASTE_CIRCLE_CONFIG_CACHE_TAG = "app-setting-taste-circle-config";
export const TASTE_CARD_CONFIG_CACHE_TAG = "app-setting-taste-card-config";
export const BADGES_CONFIG_CACHE_TAG = "app-setting-badges-config";
export const ACADEMY_CONFIG_CACHE_TAG = "app-setting-academy-config";

import {
  type TasteCircleConfig,
  DEFAULT_TASTE_CIRCLE_CONFIG,
  type TasteCardConfig,
  DEFAULT_TASTE_CARD_CONFIG,
  type BadgesConfig,
  DEFAULT_BADGES_CONFIG,
  type AcademyConfig,
  DEFAULT_ACADEMY_CONFIG,
  appSettingSchemas,
} from "@/lib/validation/settings";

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

    if (key === "taste_circle_config") {
      const parsed = appSettingSchemas.taste_circle_config.safeParse(row.value);
      const normalized = parsed.success
        ? parsed.data
        : { ...DEFAULT_TASTE_CIRCLE_CONFIG, ...(row.value as object) };
      return { success: true, value: normalized as T };
    }

    if (key === "taste_card_config") {
      const parsed = appSettingSchemas.taste_card_config.safeParse(row.value);
      const normalized = parsed.success
        ? parsed.data
        : { ...DEFAULT_TASTE_CARD_CONFIG, ...(row.value as object) };
      return { success: true, value: normalized as T };
    }

    if (key === "badges_config") {
      const parsed = appSettingSchemas.badges_config.safeParse(row.value);
      const normalized = parsed.success
        ? parsed.data
        : { ...DEFAULT_BADGES_CONFIG, ...(row.value as object) };
      return { success: true, value: normalized as T };
    }

    if (key === "academy_config") {
      const parsed = appSettingSchemas.academy_config.safeParse(row.value);
      const normalized = parsed.success
        ? parsed.data
        : { ...DEFAULT_ACADEMY_CONFIG, ...(row.value as object) };
      return { success: true, value: normalized as T };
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
 * Cached getter for permalink pages master switch.
 * Wrapped with unstable_cache (60s revalidate, tagged with 'app-setting-permalink-pages').
 */
const getCachedPermalinkPagesInternal = unstable_cache(
  async () => {
    return queryAppSettingDirect<{ enabled: boolean }>(
      "permalink_pages_enabled",
      { enabled: true }
    );
  },
  ["permalink_pages_enabled_setting"],
  {
    revalidate: 60,
    tags: [PERMALINK_PAGES_CACHE_TAG],
  }
);

/**
 * Safe accessor for the cached permalink pages switch.
 * Falls back to direct query in test or non-cache environments.
 * Default is enabled: true.
 */
export async function getCachedPermalinkPagesSetting(): Promise<
  AppSettingResult<{ enabled: boolean }>
> {
  if (process.env.NODE_ENV === "test") {
    return queryAppSettingDirect<{ enabled: boolean }>(
      "permalink_pages_enabled",
      { enabled: true }
    );
  }
  try {
    return await getCachedPermalinkPagesInternal();
  } catch {
    return queryAppSettingDirect<{ enabled: boolean }>(
      "permalink_pages_enabled",
      { enabled: true }
    );
  }
}

/**
 * Reads an app setting from public.app_settings.
 * Server-only helper (never exposed as a public server action RPC).
 * - For 'seo_indexing_enabled' and 'permalink_pages_enabled', delegates to cached readers.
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
  if (key === "permalink_pages_enabled") {
    return (await getCachedPermalinkPagesSetting()) as AppSettingResult<T>;
  }
  if (key === "taste_circle_config") {
    return (await getCachedTasteCircleConfigSetting()) as AppSettingResult<T>;
  }
  if (key === "taste_card_config") {
    return (await getCachedTasteCardConfigSetting()) as AppSettingResult<T>;
  }
  return queryAppSettingDirect<T>(key, defaultValue);
}

const getCachedTasteCircleConfigInternal = unstable_cache(
  async () => {
    return queryAppSettingDirect<TasteCircleConfig>(
      "taste_circle_config",
      DEFAULT_TASTE_CIRCLE_CONFIG
    );
  },
  ["taste_circle_config_setting"],
  {
    revalidate: 60,
    tags: [TASTE_CIRCLE_CONFIG_CACHE_TAG],
  }
);

export async function getCachedTasteCircleConfigSetting(): Promise<
  AppSettingResult<TasteCircleConfig>
> {
  if (process.env.NODE_ENV === "test") {
    return queryAppSettingDirect<TasteCircleConfig>(
      "taste_circle_config",
      DEFAULT_TASTE_CIRCLE_CONFIG
    );
  }
  try {
    return await getCachedTasteCircleConfigInternal();
  } catch {
    return queryAppSettingDirect<TasteCircleConfig>(
      "taste_circle_config",
      DEFAULT_TASTE_CIRCLE_CONFIG
    );
  }
}

const getCachedTasteCardConfigInternal = unstable_cache(
  async () => {
    return queryAppSettingDirect<TasteCardConfig>(
      "taste_card_config",
      DEFAULT_TASTE_CARD_CONFIG
    );
  },
  ["taste_card_config_setting"],
  {
    revalidate: 60,
    tags: [TASTE_CARD_CONFIG_CACHE_TAG],
  }
);

export async function getCachedTasteCardConfigSetting(): Promise<
  AppSettingResult<TasteCardConfig>
> {
  if (process.env.NODE_ENV === "test") {
    return queryAppSettingDirect<TasteCardConfig>(
      "taste_card_config",
      DEFAULT_TASTE_CARD_CONFIG
    );
  }
  try {
    return await getCachedTasteCardConfigInternal();
  } catch {
    return queryAppSettingDirect<TasteCardConfig>(
      "taste_card_config",
      DEFAULT_TASTE_CARD_CONFIG
    );
  }
}

const getCachedBadgesConfigInternal = unstable_cache(
  async () => {
    return queryAppSettingDirect<BadgesConfig>(
      "badges_config",
      DEFAULT_BADGES_CONFIG
    );
  },
  ["badges_config_setting"],
  {
    revalidate: 60,
    tags: [BADGES_CONFIG_CACHE_TAG],
  }
);

export async function getCachedBadgesConfigSetting(): Promise<
  AppSettingResult<BadgesConfig>
> {
  if (process.env.NODE_ENV === "test") {
    return queryAppSettingDirect<BadgesConfig>(
      "badges_config",
      DEFAULT_BADGES_CONFIG
    );
  }
  try {
    return await getCachedBadgesConfigInternal();
  } catch {
    return queryAppSettingDirect<BadgesConfig>(
      "badges_config",
      DEFAULT_BADGES_CONFIG
    );
  }
}

const getCachedAcademyConfigInternal = unstable_cache(
  async () => {
    return queryAppSettingDirect<AcademyConfig>(
      "academy_config",
      DEFAULT_ACADEMY_CONFIG
    );
  },
  ["academy_config_setting"],
  {
    revalidate: 60,
    tags: [ACADEMY_CONFIG_CACHE_TAG],
  }
);

export async function getCachedAcademyConfigSetting(): Promise<
  AppSettingResult<AcademyConfig>
> {
  if (process.env.NODE_ENV === "test") {
    return queryAppSettingDirect<AcademyConfig>(
      "academy_config",
      DEFAULT_ACADEMY_CONFIG
    );
  }
  try {
    return await getCachedAcademyConfigInternal();
  } catch {
    return queryAppSettingDirect<AcademyConfig>(
      "academy_config",
      DEFAULT_ACADEMY_CONFIG
    );
  }
}
