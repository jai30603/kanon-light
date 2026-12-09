import "server-only";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { logger } from "@/lib/logger";

export interface AuditEntry {
  adminId: string | null;
  /** snake_case verb, e.g. "publish_catalog", "lift_suspension". */
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
}

type Executor = Pick<typeof db, "insert">;

/**
 * Appends one row to moderation_audit_log. Best effort: an audit failure
 * (for example before migration 0035 is applied) is logged and never fails
 * the admin action it describes.
 */
export async function writeAuditLog(
  entry: AuditEntry,
  executor: Executor = db
): Promise<void> {
  try {
    await executor.insert(schema.moderationAuditLog).values({
      adminId: entry.adminId,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId.slice(0, 100),
      details: entry.details ?? {},
    });
  } catch (err) {
    logger.warn("writeAuditLog failed", { action: entry.action, err });
  }
}
