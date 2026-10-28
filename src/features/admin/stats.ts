"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-user";
import { isAdmin } from "./auth";
import { sql, eq } from "drizzle-orm";
import { logger } from "@/lib/logger";

export interface AdminStats {
  totalUsers: number;
  suspendedUsers: number;
  totalTitles: number;
  publishableTitles: number;
  adminLockedTitles: number;
  pendingReports: number;
  pendingNews: number;
}

/**
 * Fetch aggregate metrics for the admin dashboard overview.
 */
export async function getAdminStatsAction(): Promise<{
  success: boolean;
  data?: AdminStats;
  error?: string;
}> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { success: false, error: "Authentication required." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);
  if (!callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: Administrative access required.",
    };
  }

  try {
    const [
      [userStats],
      [titleStats],
      [pendingReportsResult],
      [pendingNewsResult],
    ] = await Promise.all([
      db
        .select({
          totalUsers: sql<number>`count(*)::int`,
          suspendedUsers: sql<number>`count(*) filter (where ${schema.profiles.isSuspended} = true)::int`,
        })
        .from(schema.profiles),

      db
        .select({
          totalTitles: sql<number>`count(*)::int`,
          publishableTitles: sql<number>`count(*) filter (where ${schema.titles.isPublishable} = true)::int`,
          adminLockedTitles: sql<number>`count(*) filter (where ${schema.titles.isAdminLocked} = true)::int`,
        })
        .from(schema.titles),

      db
        .select({
          pendingCount: sql<number>`count(*)::int`,
        })
        .from(schema.reports)
        .where(eq(schema.reports.status, "pending")),

      db
        .select({
          pendingCount: sql<number>`count(*)::int`,
        })
        .from(schema.newsItems)
        .where(eq(schema.newsItems.status, "pending")),
    ]);

    return {
      success: true,
      data: {
        totalUsers: userStats?.totalUsers ?? 0,
        suspendedUsers: userStats?.suspendedUsers ?? 0,
        totalTitles: titleStats?.totalTitles ?? 0,
        publishableTitles: titleStats?.publishableTitles ?? 0,
        adminLockedTitles: titleStats?.adminLockedTitles ?? 0,
        pendingReports: pendingReportsResult?.pendingCount ?? 0,
        pendingNews: pendingNewsResult?.pendingCount ?? 0,
      },
    };
  } catch (err) {
    logger.error("getAdminStatsAction error", err);
    return { success: false, error: "Failed to load admin stats." };
  }
}
