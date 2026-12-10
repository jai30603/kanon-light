/**
 * Raw SQL for Kanongram Clubs. Pure module so PGlite tests run the same
 * SQL as production.
 *
 * Clubs are public spaces: anyone can read them, members can post. A club
 * an admin hid is invisible to everyone but admins. Posts and replies by
 * suspended members, or by people the viewer blocked (or who blocked the
 * viewer), are left out.
 */
import { sql, type SQL } from "drizzle-orm";
import { publishableCheck } from "@/features/platform/title-lite";
import { notBlockedWith } from "@/features/platform/visibility";

function topicColumns(isDevMode: boolean): SQL {
  return sql`CASE WHEN t.id IS NOT NULL AND ${publishableCheck(isDevMode)} THEN t.id END AS title_id,
    t.slug AS title_slug, coalesce(t.title_english, t.title) AS display_title, t.type, t.year, t.format, t.cover_source_url`;
}

function viewerRole(viewerId: string | null, clubAlias = "c"): SQL {
  return viewerId
    ? sql`(SELECT cm.role FROM club_members cm WHERE cm.club_id = ${sql.raw(clubAlias)}.id AND cm.user_id = ${viewerId}::uuid)`
    : sql`NULL::text`;
}

/** Club directory, biggest first, or the viewer's own clubs. */
export function buildClubsQuery(o: {
  viewerId: string | null;
  isDevMode: boolean;
  limit: number;
  search?: string | null;
  mineOnly?: boolean;
}): SQL {
  const search = o.search
    ? sql`AND (c.name ILIKE ${"%" + o.search + "%"} OR c.description ILIKE ${"%" + o.search + "%"})`
    : sql``;
  const mine =
    o.mineOnly && o.viewerId
      ? sql`AND EXISTS (SELECT 1 FROM club_members m WHERE m.club_id = c.id AND m.user_id = ${o.viewerId}::uuid)`
      : sql``;
  return sql`
    SELECT c.id, c.slug, c.name, c.description, c.member_count, c.post_count, c.created_at,
           ${viewerRole(o.viewerId)} AS viewer_role,
           (SELECT max(cp.created_at) FROM club_posts cp WHERE cp.club_id = c.id) AS last_post_at,
           ${topicColumns(o.isDevMode)}
    FROM clubs c
    LEFT JOIN titles t ON t.id = c.topic_title_id
    WHERE c.admin_hidden = false ${search} ${mine}
    ORDER BY c.member_count DESC, c.post_count DESC, c.created_at DESC, c.id ASC
    LIMIT ${o.limit}
  `;
}

/** One club by slug. Hidden clubs only when includeHidden (admins). */
export function buildClubBySlugQuery(o: {
  slug: string;
  viewerId: string | null;
  isDevMode: boolean;
  includeHidden: boolean;
}): SQL {
  const hidden = o.includeHidden ? sql`` : sql`AND c.admin_hidden = false`;
  return sql`
    SELECT c.id, c.slug, c.name, c.description, c.rules, c.member_count, c.post_count,
           c.admin_hidden, c.created_at, c.owner_id,
           ${viewerRole(o.viewerId)} AS viewer_role,
           ${topicColumns(o.isDevMode)}
    FROM clubs c
    LEFT JOIN titles t ON t.id = c.topic_title_id
    WHERE c.slug = ${o.slug} ${hidden}
    LIMIT 1
  `;
}

/** Owner and moderators of a club (active accounts only). */
export function buildClubStaffQuery(clubId: string): SQL {
  return sql`
    SELECT p.id, p.username, p.display_name, p.avatar_color, m.role
    FROM club_members m
    JOIN profiles p ON p.id = m.user_id AND p.is_suspended = false
    WHERE m.club_id = ${clubId}::uuid AND m.role IN ('owner', 'moderator')
    ORDER BY (m.role = 'owner') DESC, m.joined_at ASC
  `;
}

const postColumns = (isDevMode: boolean) => sql`
  cp.id, cp.club_id, cp.body, cp.is_spoiler, cp.is_pinned, cp.reply_count, cp.created_at,
  p.id AS author_id, p.username, p.display_name, p.avatar_color,
  (SELECT m.role FROM club_members m WHERE m.club_id = cp.club_id AND m.user_id = cp.user_id) AS author_role,
  ${topicColumns(isDevMode)}`;

/** A club's posts: pinned first, then newest. */
export function buildClubPostsQuery(o: {
  clubId: string;
  viewerId: string | null;
  isDevMode: boolean;
  limit: number;
}): SQL {
  return sql`
    SELECT ${postColumns(o.isDevMode)}
    FROM club_posts cp
    JOIN profiles p ON p.id = cp.user_id AND p.is_suspended = false
    LEFT JOIN titles t ON t.id = cp.title_id
    WHERE cp.club_id = ${o.clubId}::uuid
      AND ${notBlockedWith(o.viewerId, sql`cp.user_id`)}
    ORDER BY cp.is_pinned DESC, cp.created_at DESC, cp.id DESC
    LIMIT ${o.limit}
  `;
}

/** One post, with its club slug. */
export function buildClubPostQuery(o: {
  postId: string;
  viewerId: string | null;
  isDevMode: boolean;
}): SQL {
  return sql`
    SELECT ${postColumns(o.isDevMode)}, c.slug AS club_slug
    FROM club_posts cp
    JOIN clubs c ON c.id = cp.club_id
    JOIN profiles p ON p.id = cp.user_id AND p.is_suspended = false
    LEFT JOIN titles t ON t.id = cp.title_id
    WHERE cp.id = ${o.postId}::uuid
      AND ${notBlockedWith(o.viewerId, sql`cp.user_id`)}
    LIMIT 1
  `;
}

/** Replies to one post, oldest first. */
export function buildClubRepliesQuery(o: {
  postId: string;
  viewerId: string | null;
  limit: number;
}): SQL {
  return sql`
    SELECT r.id, r.body, r.created_at,
           p.id AS author_id, p.username, p.display_name, p.avatar_color,
           (SELECT m.role FROM club_members m JOIN club_posts cp ON cp.club_id = m.club_id
             WHERE cp.id = r.post_id AND m.user_id = r.user_id) AS author_role
    FROM club_replies r
    JOIN profiles p ON p.id = r.user_id AND p.is_suspended = false
    WHERE r.post_id = ${o.postId}::uuid
      AND ${notBlockedWith(o.viewerId, sql`r.user_id`)}
    ORDER BY r.created_at ASC, r.id ASC
    LIMIT ${o.limit}
  `;
}

/** Recomputes a club's member and post counters. */
export function buildRecountClubQuery(clubId: string): SQL {
  return sql`
    UPDATE clubs SET
      member_count = (SELECT count(*)::int FROM club_members m WHERE m.club_id = ${clubId}::uuid),
      post_count = (SELECT count(*)::int FROM club_posts cp WHERE cp.club_id = ${clubId}::uuid)
    WHERE id = ${clubId}::uuid
    RETURNING member_count, post_count
  `;
}

/** Recomputes one post's reply counter. */
export function buildRecountRepliesQuery(postId: string): SQL {
  return sql`
    UPDATE club_posts
    SET reply_count = (SELECT count(*)::int FROM club_replies r WHERE r.post_id = ${postId}::uuid)
    WHERE id = ${postId}::uuid
    RETURNING reply_count
  `;
}

/**
 * Notifies a post's author about a reply. Skips self-replies, suspended
 * recipients, blocks in either direction, and an unread notification the
 * same person already has for the same post from the same actor.
 */
export function buildClubReplyNotificationQuery(o: {
  postId: string;
  actorId: string;
}): SQL {
  return sql`
    INSERT INTO notifications (recipient_id, actor_id, type, club_post_id)
    SELECT cp.user_id, ${o.actorId}::uuid, 'club_reply', cp.id
    FROM club_posts cp
    JOIN profiles rp ON rp.id = cp.user_id AND rp.is_suspended = false
    WHERE cp.id = ${o.postId}::uuid
      AND cp.user_id <> ${o.actorId}::uuid
      AND ${notBlockedWith(o.actorId, sql`cp.user_id`)}
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.recipient_id = cp.user_id AND n.actor_id = ${o.actorId}::uuid
          AND n.type = 'club_reply' AND n.club_post_id = cp.id AND n.is_read = false
      )
    RETURNING id
  `;
}

/** Club slug and post id for club_reply notifications, by notification id. */
export function buildClubReplyLinksQuery(notificationIds: string[]): SQL {
  const ids = sql.join(
    notificationIds.map((id) => sql`${id}::uuid`),
    sql`, `
  );
  return sql`
    SELECT n.id AS notification_id, cp.id AS post_id, c.slug AS club_slug, c.name AS club_name
    FROM notifications n
    JOIN club_posts cp ON cp.id = n.club_post_id
    JOIN clubs c ON c.id = cp.club_id
    WHERE n.id IN (${ids})
  `;
}
