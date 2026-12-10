/**
 * Shared raw-SQL visibility pieces for platform v2 surfaces. Pure module.
 */
import { sql, type SQL } from "drizzle-orm";

/**
 * True when there is no block in either direction between the viewer and
 * the user in `userColumn`. Always true for guests.
 */
export function notBlockedWith(viewerId: string | null, userColumn: SQL): SQL {
  if (!viewerId) return sql`true`;
  return sql`NOT EXISTS (
    SELECT 1 FROM blocks bl
    WHERE (bl.blocker_id = ${viewerId}::uuid AND bl.blocked_id = ${userColumn})
       OR (bl.blocker_id = ${userColumn} AND bl.blocked_id = ${viewerId}::uuid)
  )`;
}

/**
 * True when the viewer may see activity by the profile alias `p`: the
 * profile is public, is the viewer, or the viewer is an accepted follower.
 */
export function profileVisibleTo(viewerId: string | null, alias = "p"): SQL {
  const p = sql.raw(alias);
  if (!viewerId) return sql`${p}.is_private = false`;
  return sql`(${p}.is_private = false OR ${p}.id = ${viewerId}::uuid OR EXISTS (
    SELECT 1 FROM follows fv
    WHERE fv.follower_id = ${viewerId}::uuid AND fv.following_id = ${p}.id AND fv.status = 'accepted'
  ))`;
}
