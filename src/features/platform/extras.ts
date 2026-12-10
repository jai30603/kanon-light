import "server-only";
import { eq, inArray, and } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { logger } from "@/lib/logger";

export interface ProfileExtras {
  onboardedAt: string | null;
  spoilerShield: boolean;
  isTrustedCritic: boolean;
  equippedFrame: string | null;
  equippedBanner: string | null;
}

export const EMPTY_EXTRAS: ProfileExtras = {
  onboardedAt: null,
  spoilerShield: false,
  isTrustedCritic: false,
  equippedFrame: null,
  equippedBanner: null,
};

/** One member's side-table settings. Fails soft to defaults. */
export async function getProfileExtras(
  userId: string | null | undefined
): Promise<ProfileExtras> {
  if (!userId) return EMPTY_EXTRAS;
  try {
    const [row] = await db
      .select()
      .from(schema.profileExtras)
      .where(eq(schema.profileExtras.userId, userId))
      .limit(1);
    if (!row) return EMPTY_EXTRAS;
    return {
      onboardedAt: row.onboardedAt ? row.onboardedAt.toISOString() : null,
      spoilerShield: row.spoilerShield,
      isTrustedCritic: row.isTrustedCritic,
      equippedFrame: row.equippedFrame,
      equippedBanner: row.equippedBanner,
    };
  } catch (err) {
    logger.warn("getProfileExtras failed", err);
    return EMPTY_EXTRAS;
  }
}

/** Which of these users are trusted critics. Fails soft to none. */
export async function getTrustedCriticIds(
  userIds: Array<string | null | undefined>
): Promise<string[]> {
  const ids = [...new Set(userIds.filter((x): x is string => Boolean(x)))];
  if (ids.length === 0) return [];
  try {
    const rows = await db
      .select({ userId: schema.profileExtras.userId })
      .from(schema.profileExtras)
      .where(
        and(
          inArray(schema.profileExtras.userId, ids),
          eq(schema.profileExtras.isTrustedCritic, true)
        )
      );
    return rows.map((r) => r.userId);
  } catch (err) {
    logger.warn("getTrustedCriticIds failed", err);
    return [];
  }
}

/** Every trusted critic (a small, admin-curated set). Admin pages only. */
export async function getAllTrustedCriticIds(): Promise<string[]> {
  try {
    const rows = await db
      .select({ userId: schema.profileExtras.userId })
      .from(schema.profileExtras)
      .where(eq(schema.profileExtras.isTrustedCritic, true))
      .limit(1000);
    return rows.map((r) => r.userId);
  } catch (err) {
    logger.warn("getAllTrustedCriticIds failed", err);
    return [];
  }
}
