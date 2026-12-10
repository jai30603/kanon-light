/**
 * Trust and safety SQL: appeals queue and moderation audit log.
 * Pure module (PGlite-tested).
 */
import { sql, type SQL } from "drizzle-orm";

export type AppealStatus = "pending" | "upheld" | "lifted";

/** Appeals with the member and the suspension they appeal, newest first. */
export function buildAppealsQuery(status: AppealStatus, limit: number): SQL {
  return sql`
    SELECT a.id, a.body, a.status, a.created_at, a.reviewed_at,
           a.user_id, p.username, p.avatar_color, p.is_suspended,
           s.id AS suspension_id, s.reason, s.suspended_at, s.lifted_at,
           r.username AS reviewer_username
    FROM suspension_appeals a
    JOIN profiles p ON p.id = a.user_id
    JOIN user_suspensions s ON s.id = a.suspension_id
    LEFT JOIN profiles r ON r.id = a.reviewed_by
    WHERE a.status = ${status}
    ORDER BY a.created_at ${status === "pending" ? sql`ASC` : sql`DESC`}, a.id ASC
    LIMIT ${limit}
  `;
}

/**
 * Settles one pending appeal. Pending-only: a second decision on the same
 * appeal changes nothing and returns no row. When lifted, the suspension is
 * closed and the profile flag cleared in the same statement.
 */
export function buildResolveAppealQuery(
  appealId: string,
  adminId: string,
  decision: "upheld" | "lifted"
): SQL {
  const lift =
    decision === "lifted"
      ? sql`,
    lifted AS (
      UPDATE user_suspensions s SET lifted_at = now(), lifted_by = ${adminId}::uuid
      FROM settled WHERE s.id = settled.suspension_id AND s.lifted_at IS NULL
      RETURNING s.user_id
    ),
    unflag AS (
      UPDATE profiles p SET is_suspended = false
      FROM settled
      WHERE p.id = settled.user_id
        AND NOT EXISTS (
          SELECT 1 FROM user_suspensions o
          WHERE o.user_id = settled.user_id AND o.lifted_at IS NULL
            AND o.id <> settled.suspension_id
        )
      RETURNING p.id
    )`
      : sql``;
  return sql`
    WITH settled AS (
      UPDATE suspension_appeals
      SET status = ${decision}, reviewed_by = ${adminId}::uuid, reviewed_at = now()
      WHERE id = ${appealId}::uuid AND status = 'pending'
      RETURNING id, user_id, suspension_id
    )${lift}
    SELECT settled.id, settled.user_id, p.username
    FROM settled JOIN profiles p ON p.id = settled.user_id
  `;
}

/** The member's open suspension and any appeal already filed for it. */
export function buildOwnAppealStateQuery(userId: string): SQL {
  return sql`
    SELECT s.id AS suspension_id, a.id AS appeal_id, a.status, a.created_at
    FROM user_suspensions s
    LEFT JOIN suspension_appeals a ON a.suspension_id = s.id
    WHERE s.user_id = ${userId}::uuid AND s.lifted_at IS NULL
    ORDER BY s.suspended_at DESC
    LIMIT 1
  `;
}

/** Latest audit entries with the admin's username (null when deleted). */
export function buildAuditLogQuery(limit: number): SQL {
  return sql`
    SELECT l.id, l.action, l.target_type, l.target_id, l.details, l.created_at,
           p.username AS admin_username
    FROM moderation_audit_log l
    LEFT JOIN profiles p ON p.id = l.admin_id
    ORDER BY l.created_at DESC, l.id DESC
    LIMIT ${limit}
  `;
}
