/**
 * Raw SQL for the profile Verdicts tab: every title a user rated, newest
 * first, publishable titles only. Pure module so PGlite tests run it.
 */
import { sql, type SQL } from "drizzle-orm";
import {
  publishableCheck,
  titleLiteColumns,
} from "@/features/platform/title-lite";

export const PROFILE_VERDICTS_LIMIT = 60;

export function buildProfileVerdictsQuery(o: {
  userId: string;
  isDevMode: boolean;
  limit?: number;
}): SQL {
  const limit = Math.min(Math.max(1, o.limit ?? PROFILE_VERDICTS_LIMIT), 200);
  return sql`
    SELECT ${titleLiteColumns("t")}, r.verdict, r.updated_at AS rated_at,
           EXISTS (
             SELECT 1 FROM reviews rv
             WHERE rv.user_id = r.user_id AND rv.title_id = r.title_id
           ) AS has_review
    FROM ratings r
    JOIN titles t ON t.id = r.title_id
    WHERE r.user_id = ${o.userId}::uuid
      AND ${publishableCheck(o.isDevMode)}
    ORDER BY r.updated_at DESC, t.id ASC
    LIMIT ${limit}
  `;
}
