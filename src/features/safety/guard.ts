import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getAppSetting } from "@/features/admin/settings-query";
import { getPlatformFeatures } from "@/features/platform/config";
import { logger } from "@/lib/logger";
import {
  WORD_FILTER_ERROR,
  findBlockedWord,
  isNewAccount,
  limitFor,
} from "./word-filter";

/**
 * Returns an error message when any text contains a filtered word, else
 * null. No-op unless the wordFilter switch is on. Fails open on a settings
 * read error (the list is a nicety, not a security boundary).
 */
export async function checkUserText(
  ...texts: Array<string | null | undefined>
): Promise<string | null> {
  const features = await getPlatformFeatures();
  if (!features.wordFilter) return null;
  try {
    const setting = await getAppSetting<{ words: string[] }>("word_filter", {
      words: [],
    });
    const words = setting.value?.words ?? [];
    for (const t of texts) {
      if (t && findBlockedWord(t, words)) return WORD_FILTER_ERROR;
    }
  } catch (err) {
    logger.warn("checkUserText failed", err);
  }
  return null;
}

/**
 * Rate-limit ceiling for a posting action: a third of `base` for accounts
 * younger than 24 hours when the newAccountLimits switch is on.
 */
export async function postingLimit(
  userId: string,
  base: number
): Promise<number> {
  const features = await getPlatformFeatures();
  if (!features.newAccountLimits) return base;
  try {
    const [row] = await db
      .select({ createdAt: schema.profiles.createdAt })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, userId))
      .limit(1);
    return limitFor(base, row ? isNewAccount(row.createdAt) : false);
  } catch (err) {
    logger.warn("postingLimit failed", err);
    return base;
  }
}
