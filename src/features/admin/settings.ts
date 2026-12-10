"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireAdmin } from "@/features/admin/auth";
import { revalidatePath, revalidateTag } from "next/cache";
import {
  SEO_INDEXING_CACHE_TAG,
  PERMALINK_PAGES_CACHE_TAG,
  TASTE_CIRCLE_CONFIG_CACHE_TAG,
  TASTE_CARD_CONFIG_CACHE_TAG,
  BADGES_CONFIG_CACHE_TAG,
  ACADEMY_CONFIG_CACHE_TAG,
} from "@/features/admin/settings-query";
import { PLATFORM_FEATURES_CACHE_TAG } from "@/features/platform/config";
import { writeAuditLog } from "@/features/platform/audit";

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
    const auth = await requireAdmin();
    if (!auth.ok) {
      return { success: false, error: auth.error };
    }
    const session = auth.user;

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

    await writeAuditLog({
      adminId: session.user.id,
      action: "update_setting",
      targetType: "app_setting",
      targetId: key,
      details:
        key === "word_filter"
          ? { words: (value as { words?: unknown[] })?.words?.length ?? 0 }
          : {},
    });

    revalidatePath("/admin");

    if (key === "seo_indexing_enabled") {
      try {
        revalidateTag(SEO_INDEXING_CACHE_TAG, "max");
        revalidatePath("/robots.txt");
        revalidatePath("/sitemap.xml");
      } catch (cacheErr) {
        logger.warn(
          "Failed to revalidate SEO indexing cache tag/paths",
          cacheErr
        );
      }
    }

    if (key === "permalink_pages_enabled") {
      try {
        revalidateTag(PERMALINK_PAGES_CACHE_TAG, "max");
        revalidatePath("/sitemap.xml");
      } catch (cacheErr) {
        logger.warn("Failed to revalidate permalink pages cache tag", cacheErr);
      }
    }

    if (key === "platform_features") {
      try {
        revalidateTag(PLATFORM_FEATURES_CACHE_TAG, "max");
        // Navigation, home rows and covers all read these switches.
        revalidatePath("/", "layout");
      } catch (cacheErr) {
        logger.warn("Failed to revalidate platform features cache", cacheErr);
      }
    }

    if (key === "taste_circle_config") {
      try {
        revalidateTag(TASTE_CIRCLE_CONFIG_CACHE_TAG, "max");
      } catch (cacheErr) {
        logger.warn(
          "Failed to revalidate taste circle config cache tag",
          cacheErr
        );
      }
    }

    if (key === "taste_card_config") {
      try {
        revalidateTag(TASTE_CARD_CONFIG_CACHE_TAG, "max");
        revalidatePath("/card");
      } catch (cacheErr) {
        logger.warn(
          "Failed to revalidate taste card config cache tag",
          cacheErr
        );
      }
    }

    if (key === "badges_config") {
      try {
        revalidateTag(BADGES_CONFIG_CACHE_TAG, "max");
      } catch (cacheErr) {
        logger.warn("Failed to revalidate badges config cache tag", cacheErr);
      }
    }

    if (key === "academy_config") {
      try {
        revalidateTag(ACADEMY_CONFIG_CACHE_TAG, "max");
      } catch (cacheErr) {
        logger.warn("Failed to revalidate academy config cache tag", cacheErr);
      }
    }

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
