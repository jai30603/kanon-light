import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import { logger } from "@/lib/logger";

export interface InviteTarget {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  ratedCount: number;
}

async function publishableRatingCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.ratings)
    .innerJoin(schema.titles, eq(schema.ratings.titleId, schema.titles.id))
    .where(
      isDevUnpublishedMode()
        ? eq(schema.ratings.userId, userId)
        : and(
            eq(schema.ratings.userId, userId),
            eq(schema.titles.isPublishable, true)
          )
    );
  return Number(row?.n ?? 0);
}

/**
 * The person behind an invite link, or null. Uniform null for unknown,
 * private, suspended or Taste Circle opted-out profiles, so the page is
 * no existence oracle.
 */
export async function getInviteTarget(
  username: string
): Promise<InviteTarget | null> {
  try {
    const [p] = await db
      .select({
        id: schema.profiles.id,
        username: schema.profiles.username,
        displayName: schema.profiles.displayName,
        avatarColor: schema.profiles.avatarColor,
        isPrivate: schema.profiles.isPrivate,
        isSuspended: schema.profiles.isSuspended,
        optOut: schema.profiles.tasteCircleOptOut,
      })
      .from(schema.profiles)
      .where(sql`lower(${schema.profiles.username}) = ${username}`)
      .limit(1);
    if (!p || p.isPrivate || p.isSuspended || p.optOut) return null;
    return {
      id: p.id,
      username: p.username,
      displayName: p.displayName,
      avatarColor: p.avatarColor,
      ratedCount: await publishableRatingCount(p.id),
    };
  } catch (err) {
    logger.warn("invites.getInviteTarget failed", err);
    return null;
  }
}

/** The viewer's side of the Taste Circle gate. */
export async function getViewerTasteGate(viewerId: string): Promise<{
  tasteEnabled: boolean;
  viewerOptedOut: boolean;
  ratedCount: number;
  gate: number;
}> {
  try {
    const config = (await getCachedTasteCircleConfigSetting()).value;
    const [me] = await db
      .select({ optOut: schema.profiles.tasteCircleOptOut })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, viewerId))
      .limit(1);
    return {
      tasteEnabled: Boolean(config?.enabled),
      viewerOptedOut: Boolean(me?.optOut),
      ratedCount: await publishableRatingCount(viewerId),
      gate: config?.gateRatings ?? 5,
    };
  } catch (err) {
    logger.warn("invites.getViewerTasteGate failed", err);
    return {
      tasteEnabled: false,
      viewerOptedOut: false,
      ratedCount: 0,
      gate: 5,
    };
  }
}
