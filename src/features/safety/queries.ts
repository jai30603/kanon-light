import "server-only";
import { queryRows } from "@/features/platform/run";
import { logger } from "@/lib/logger";
import {
  buildAppealsQuery,
  buildAuditLogQuery,
  buildOwnAppealStateQuery,
  type AppealStatus,
} from "./sql";

export interface AppealRow {
  id: string;
  body: string;
  status: AppealStatus;
  createdAt: string;
  reviewedAt: string | null;
  userId: string;
  username: string;
  avatarColor: string;
  reason: string;
  suspendedAt: string;
  reviewerUsername: string | null;
}

export interface OwnAppealState {
  suspensionId: string;
  appealStatus: AppealStatus | null;
  appealedAt: string | null;
}

export interface AuditRow {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  createdAt: string;
  adminUsername: string | null;
}

const iso = (v: string | Date | null): string | null =>
  v === null ? null : new Date(v).toISOString();

export async function listAppeals(
  status: AppealStatus,
  limit = 50
): Promise<AppealRow[]> {
  try {
    const rows = await queryRows<{
      id: string;
      body: string;
      status: AppealStatus;
      created_at: string | Date;
      reviewed_at: string | Date | null;
      user_id: string;
      username: string;
      avatar_color: string;
      reason: string;
      suspended_at: string | Date;
      reviewer_username: string | null;
    }>(buildAppealsQuery(status, limit));
    return rows.map((r) => ({
      id: r.id,
      body: r.body,
      status: r.status,
      createdAt: iso(r.created_at)!,
      reviewedAt: iso(r.reviewed_at),
      userId: r.user_id,
      username: r.username,
      avatarColor: r.avatar_color,
      reason: r.reason,
      suspendedAt: iso(r.suspended_at)!,
      reviewerUsername: r.reviewer_username,
    }));
  } catch (err) {
    logger.warn("listAppeals failed", { err });
    return [];
  }
}

/** Null when the member has no open suspension or on any error. */
export async function getOwnAppealState(
  userId: string
): Promise<OwnAppealState | null> {
  try {
    const [row] = await queryRows<{
      suspension_id: string;
      status: AppealStatus | null;
      created_at: string | Date | null;
    }>(buildOwnAppealStateQuery(userId));
    if (!row) return null;
    return {
      suspensionId: row.suspension_id,
      appealStatus: row.status,
      appealedAt: iso(row.created_at),
    };
  } catch (err) {
    logger.warn("getOwnAppealState failed", { err });
    return null;
  }
}

export async function listAuditLog(limit = 100): Promise<AuditRow[]> {
  try {
    const rows = await queryRows<{
      id: string;
      action: string;
      target_type: string;
      target_id: string;
      details: Record<string, unknown> | string | null;
      created_at: string | Date;
      admin_username: string | null;
    }>(buildAuditLogQuery(limit));
    return rows.map((r) => ({
      id: r.id,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      details:
        typeof r.details === "string"
          ? (JSON.parse(r.details) as Record<string, unknown>)
          : (r.details ?? {}),
      createdAt: iso(r.created_at)!,
      adminUsername: r.admin_username,
    }));
  } catch (err) {
    logger.warn("listAuditLog failed", { err });
    return [];
  }
}
