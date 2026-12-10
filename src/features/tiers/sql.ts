/**
 * Raw SQL for tier lists. Pure module so PGlite tests run the same SQL.
 *
 * A list is visible to its owner always, and to others when it is public,
 * its owner is an active, non-private account (or the viewer follows a
 * private owner) and there is no block either way.
 */
import { sql, type SQL } from "drizzle-orm";
import {
  publishableCheck,
  titleLiteColumns,
} from "@/features/platform/title-lite";
import {
  notBlockedWith,
  profileVisibleTo,
} from "@/features/platform/visibility";

function visibleList(viewerId: string | null): SQL {
  const own = viewerId ? sql`tl.user_id = ${viewerId}::uuid OR` : sql``;
  return sql`(${own} (
    tl.is_public = true AND p.is_suspended = false
    AND ${profileVisibleTo(viewerId, "p")}
    AND ${notBlockedWith(viewerId, sql`tl.user_id`)}
  ))`;
}

/** Gallery: public lists newest first, or one user's lists. */
export function buildTierListsQuery(o: {
  viewerId: string | null;
  isDevMode: boolean;
  limit: number;
  ownerId?: string;
}): SQL {
  const owner = o.ownerId ? sql`AND tl.user_id = ${o.ownerId}::uuid` : sql``;
  return sql`
    SELECT tl.id, tl.name, tl.description, tl.is_public, tl.tiers, tl.updated_at,
           p.id AS owner_id, p.username, p.display_name, p.avatar_color,
           (SELECT count(*)::int FROM tier_list_items i JOIN titles t ON t.id = i.title_id
             WHERE i.tier_list_id = tl.id AND ${publishableCheck(o.isDevMode)}) AS item_count,
           (SELECT json_agg(x ORDER BY x.ord) FROM (
              SELECT t.id AS title_id, t.slug, coalesce(t.title_english, t.title) AS display_title,
                     t.type, t.year, t.format, t.cover_source_url,
                     (array_position(ARRAY(SELECT jsonb_array_elements(tl.tiers)->>'key'), i.tier_key) * 1000 + i.position) AS ord
              FROM tier_list_items i JOIN titles t ON t.id = i.title_id
              WHERE i.tier_list_id = tl.id AND ${publishableCheck(o.isDevMode)}
              ORDER BY ord LIMIT 4
           ) x) AS preview
    FROM tier_lists tl
    JOIN profiles p ON p.id = tl.user_id
    WHERE ${visibleList(o.viewerId)} ${owner}
    ORDER BY tl.updated_at DESC, tl.id DESC
    LIMIT ${o.limit}
  `;
}

/** One list's header, if the viewer may see it. */
export function buildTierListQuery(o: {
  id: string;
  viewerId: string | null;
}): SQL {
  return sql`
    SELECT tl.id, tl.name, tl.description, tl.is_public, tl.tiers, tl.created_at, tl.updated_at,
           p.id AS owner_id, p.username, p.display_name, p.avatar_color
    FROM tier_lists tl
    JOIN profiles p ON p.id = tl.user_id
    WHERE tl.id = ${o.id}::uuid AND ${visibleList(o.viewerId)}
    LIMIT 1
  `;
}

/** One list's items (publishable titles only), in tier order. */
export function buildTierListItemsQuery(o: {
  id: string;
  isDevMode: boolean;
}): SQL {
  return sql`
    SELECT ${titleLiteColumns("t")}, i.tier_key, i.position
    FROM tier_list_items i
    JOIN titles t ON t.id = i.title_id
    WHERE i.tier_list_id = ${o.id}::uuid AND ${publishableCheck(o.isDevMode)}
    ORDER BY i.tier_key ASC, i.position ASC, t.id ASC
  `;
}
