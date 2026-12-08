import "server-only";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import type { VerdictLevel } from "@/lib/verdict-config";

export interface VerdictSummary {
  v1Count: number;
  v2Count: number;
  v3Count: number;
  v4Count: number;
  v5Count: number;
  v6Count: number;
  totalCount: number;
}

export async function getUserRating(
  titleId: string,
  userId?: string
): Promise<VerdictLevel | null> {
  if (!userId) return null;

  const [row] = await db
    .select({ verdict: schema.ratings.verdict })
    .from(schema.ratings)
    .where(
      and(
        eq(schema.ratings.titleId, titleId),
        eq(schema.ratings.userId, userId)
      )
    )
    .limit(1);

  return (row?.verdict as VerdictLevel) || null;
}

export async function getTitleVerdictSummary(
  titleId: string
): Promise<VerdictSummary> {
  const [row] = await db
    .select()
    .from(schema.titlesVerdictSummary)
    .where(eq(schema.titlesVerdictSummary.titleId, titleId))
    .limit(1);

  if (!row) {
    return {
      v1Count: 0,
      v2Count: 0,
      v3Count: 0,
      v4Count: 0,
      v5Count: 0,
      v6Count: 0,
      totalCount: 0,
    };
  }

  return {
    v1Count: row.v1Count,
    v2Count: row.v2Count,
    v3Count: row.v3Count,
    v4Count: row.v4Count,
    v5Count: row.v5Count,
    v6Count: row.v6Count,
    totalCount: row.totalCount,
  };
}
