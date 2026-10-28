import "server-only";

import { db } from "@/db";
import { sql } from "drizzle-orm";
import { normalizeSearchTerm } from "@/features/catalog/search";

export interface UserSearchResult {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarColor: string;
  isPrivate: boolean;
  followerCount: number;
  score?: number;
}

export interface UserSearchOptions {
  limit?: number;
  excludeUserId?: string | null;
  includeSuspended?: boolean;
}

/**
 * Search user profiles using pg_trgm similarity and prefix/contains ranking boosts.
 * Private profiles are returned as findable (only public header metadata: username,
 * display name, avatar, privacy flag, and follower count). No private ratings,
 * reviews, or library data are included.
 */
export async function searchUsers(
  query: string,
  options: UserSearchOptions = {}
): Promise<UserSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const normalized = normalizeSearchTerm(trimmed);
  if (!normalized) {
    return [];
  }

  const limit = Math.min(Math.max(options.limit ?? 10, 1), 25);
  const prefixPattern = `${normalized}%`;
  const containsPattern = `%${normalized}%`;

  const suspendedFilter = options.includeSuspended
    ? sql``
    : sql`AND p.is_suspended = false`;

  const excludeFilter = options.excludeUserId
    ? sql`AND p.id != ${options.excludeUserId}
         AND NOT EXISTS (
           SELECT 1 FROM blocks b
           WHERE (b.blocker_id = ${options.excludeUserId} AND b.blocked_id = p.id)
              OR (b.blocker_id = p.id AND b.blocked_id = ${options.excludeUserId})
         )`
    : sql``;

  const querySql = sql`
    WITH matched_profiles AS (
      SELECT 
        p.id,
        p.username,
        p.display_name,
        p.bio,
        p.avatar_color,
        p.is_private,
        p.created_at,
        COALESCE((
          SELECT count(*)::int 
          FROM follows f 
          JOIN profiles fp ON fp.id = f.follower_id
          WHERE f.following_id = p.id 
            AND f.status = 'accepted'
            AND fp.is_suspended = false
        ), 0) AS follower_count,
        GREATEST(
          CASE 
            WHEN lower(p.username) = ${normalized} THEN 1.0
            WHEN lower(p.username) LIKE ${prefixPattern} THEN 0.95
            WHEN lower(coalesce(p.display_name, '')) LIKE ${prefixPattern} THEN 0.85
            WHEN lower(p.username) LIKE ${containsPattern} THEN 0.75
            WHEN lower(coalesce(p.display_name, '')) LIKE ${containsPattern} THEN 0.65
            ELSE similarity(lower(p.username), ${normalized})
          END,
          similarity(lower(coalesce(p.display_name, '')), ${normalized}) * 0.8
        ) AS match_score
      FROM profiles p
      WHERE 1=1
        ${suspendedFilter}
        ${excludeFilter}
        AND (
          lower(p.username) LIKE ${containsPattern}
          OR lower(coalesce(p.display_name, '')) LIKE ${containsPattern}
          OR similarity(lower(p.username), ${normalized}) >= 0.15
          OR similarity(lower(coalesce(p.display_name, '')), ${normalized}) >= 0.15
        )
    )
    SELECT 
      id,
      username,
      display_name,
      bio,
      avatar_color,
      is_private,
      follower_count,
      match_score
    FROM matched_profiles
    WHERE match_score >= 0.15
    ORDER BY 
      match_score DESC,
      follower_count DESC,
      created_at DESC
    LIMIT ${limit};
  `;

  const rows = (await db.execute(querySql)) as unknown as Array<{
    id: string;
    username: string;
    display_name: string | null;
    bio: string | null;
    avatar_color: string;
    is_private: boolean;
    follower_count: number;
    match_score: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    displayName: r.display_name,
    bio: r.bio,
    avatarColor: r.avatar_color,
    isPrivate: Boolean(r.is_private),
    followerCount: Number(r.follower_count || 0),
    score: Number(r.match_score || 0),
  }));
}
