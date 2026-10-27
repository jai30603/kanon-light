"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { isAdmin, isUserSuspended } from "./auth";
import {
  submitReportSchema,
  moderateReportSchema,
  type SubmitReportInput,
} from "@/lib/validation/admin";
import { eq, sql, desc } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AdminReportRow {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  status: string;
  createdAt: Date;
  resolvedAt: Date | null;
  reporter: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
  };
  resolver?: {
    id: string;
    username: string;
    displayName: string | null;
  } | null;
}

/**
 * Submit a report against content or a user.
 * Open to any authenticated, non-suspended user with rate limiting (10/hr).
 */
export async function submitReportAction(
  input: SubmitReportInput
): Promise<ActionResponse<{ id: string; status: string }>> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return {
      success: false,
      error: "Authentication required to submit reports.",
    };
  }

  // Suspended users cannot submit reports
  const suspended = await isUserSuspended(session.user.id);
  if (suspended) {
    return {
      success: false,
      error: "Account suspended. You cannot submit reports.",
    };
  }

  const parsed = submitReportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid report input.",
    };
  }

  // Rate limit: 10 reports per hour per user
  const rateLimitResult = await checkRateLimit({
    key: `report_submission:${session.user.id}`,
    maxAttempts: 10,
    windowMs: 60 * 60 * 1000,
  });

  if (!rateLimitResult.success) {
    return {
      success: false,
      error:
        "Report submission limit reached. Please wait before submitting another report.",
    };
  }

  // If reporting a comment, verify the comment exists and is visible to the reporter
  if (parsed.data.targetType === "comment") {
    const [comment] = await db
      .select({
        id: schema.comments.id,
        authorId: schema.comments.authorId,
        reviewId: schema.comments.reviewId,
        collectionId: schema.comments.collectionId,
        deletedAt: schema.comments.deletedAt,
      })
      .from(schema.comments)
      .where(eq(schema.comments.id, parsed.data.targetId))
      .limit(1);

    if (!comment || comment.deletedAt) {
      return {
        success: false,
        error: "Comment not found.",
      };
    }

    const { verifyCommentTargetVisibility } =
      await import("@/features/comments/queries");
    const { checkBlockStatus } = await import("@/features/chats/queries");

    const targetType = comment.reviewId ? "review" : "collection";
    const targetId = comment.reviewId || comment.collectionId!;

    const vis = await verifyCommentTargetVisibility({
      targetType,
      targetId,
      viewerId: session.user.id,
    });

    if (!vis.canView) {
      return {
        success: false,
        error: "Comment not found or not accessible.",
      };
    }

    const blockStatus = await checkBlockStatus(
      session.user.id,
      comment.authorId
    );
    if (blockStatus.isBlocked) {
      return {
        success: false,
        error: "Comment not accessible.",
      };
    }
  }

  try {
    const [inserted] = await db
      .insert(schema.reports)
      .values({
        reporterId: session.user.id,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
        reason: parsed.data.reason,
        status: "pending",
      })
      .returning({
        id: schema.reports.id,
        status: schema.reports.status,
      });

    return {
      success: true,
      data: {
        id: inserted.id,
        status: inserted.status,
      },
    };
  } catch (err) {
    console.error("submitReportAction error:", err);
    return {
      success: false,
      error: "Failed to submit report. Please try again.",
    };
  }
}

/**
 * List reports for admin review.
 */
export async function listReportsAction(
  options: {
    status?: "pending" | "resolved" | "dismissed" | "all";
    page?: number;
    limit?: number;
  } = {}
): Promise<ActionResponse<{ reports: AdminReportRow[]; total: number }>> {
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

  const page = Math.max(options.page ?? 1, 1);
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
  const offset = (page - 1) * limit;

  try {
    const statusFilter =
      options.status && options.status !== "all"
        ? eq(schema.reports.status, options.status)
        : undefined;

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.reports)
      .where(statusFilter);

    const rows = await db
      .select({
        id: schema.reports.id,
        targetType: schema.reports.targetType,
        targetId: schema.reports.targetId,
        reason: schema.reports.reason,
        status: schema.reports.status,
        createdAt: schema.reports.createdAt,
        resolvedAt: schema.reports.resolvedAt,
        reporterId: schema.reports.reporterId,
        reporterUsername: schema.profiles.username,
        reporterDisplayName: schema.profiles.displayName,
        reporterAvatarColor: schema.profiles.avatarColor,
      })
      .from(schema.reports)
      .leftJoin(
        schema.profiles,
        eq(schema.reports.reporterId, schema.profiles.id)
      )
      .where(statusFilter)
      .orderBy(
        // Pending reports first, then newest
        sql`CASE WHEN ${schema.reports.status} = 'pending' THEN 0 ELSE 1 END ASC`,
        desc(schema.reports.createdAt)
      )
      .limit(limit)
      .offset(offset);

    const mapped: AdminReportRow[] = rows.map((r) => ({
      id: r.id,
      targetType: r.targetType,
      targetId: r.targetId,
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt,
      resolvedAt: r.resolvedAt,
      reporter: {
        id: r.reporterId,
        username: r.reporterUsername || "anonymous",
        displayName: r.reporterDisplayName,
        avatarColor: r.reporterAvatarColor || "text-primary",
      },
    }));

    return {
      success: true,
      data: {
        reports: mapped,
        total: countResult?.count ?? 0,
      },
    };
  } catch (err) {
    console.error("listReportsAction error:", err);
    return { success: false, error: "Failed to load reports." };
  }
}

/**
 * Mark a report as resolved.
 */
export async function resolveReportAction(
  reportId: string
): Promise<ActionResponse<{ id: string; status: string }>> {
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

  const parsed = moderateReportSchema.safeParse({ reportId });
  if (!parsed.success) {
    return { success: false, error: "Invalid report ID." };
  }

  try {
    const [updated] = await db
      .update(schema.reports)
      .set({
        status: "resolved",
        resolvedBy: session.user.id,
        resolvedAt: new Date(),
      })
      .where(eq(schema.reports.id, reportId))
      .returning({
        id: schema.reports.id,
        status: schema.reports.status,
      });

    if (!updated) {
      return { success: false, error: "Report not found." };
    }

    revalidatePath("/admin/reports");
    revalidatePath("/admin");

    return {
      success: true,
      data: { id: updated.id, status: updated.status },
    };
  } catch (err) {
    console.error("resolveReportAction error:", err);
    return { success: false, error: "Failed to resolve report." };
  }
}

/**
 * Dismiss a report.
 */
export async function dismissReportAction(
  reportId: string
): Promise<ActionResponse<{ id: string; status: string }>> {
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

  const parsed = moderateReportSchema.safeParse({ reportId });
  if (!parsed.success) {
    return { success: false, error: "Invalid report ID." };
  }

  try {
    const [updated] = await db
      .update(schema.reports)
      .set({
        status: "dismissed",
        resolvedBy: session.user.id,
        resolvedAt: new Date(),
      })
      .where(eq(schema.reports.id, reportId))
      .returning({
        id: schema.reports.id,
        status: schema.reports.status,
      });

    if (!updated) {
      return { success: false, error: "Report not found." };
    }

    revalidatePath("/admin/reports");
    revalidatePath("/admin");

    return {
      success: true,
      data: { id: updated.id, status: updated.status },
    };
  } catch (err) {
    console.error("dismissReportAction error:", err);
    return { success: false, error: "Failed to dismiss report." };
  }
}
