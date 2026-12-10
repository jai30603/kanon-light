/**
 * Raw SQL for Kanongram Arena (versus polls). Pure module so PGlite tests
 * run the same SQL as production.
 */
import { sql, type SQL } from "drizzle-orm";
import {
  publishableCheck,
  titleLiteColumns,
} from "@/features/platform/title-lite";
import { notBlockedWith } from "@/features/platform/visibility";

/**
 * Open (and recently ended) polls the viewer may see, newest first, with
 * featured polls on top. A poll is hidden when it was removed, when its
 * creator is suspended or blocked either way, or when any title option is
 * not publishable. Each row carries its options as JSON.
 */
export function buildArenaPollsQuery(o: {
  viewerId: string | null;
  isDevMode: boolean;
  limit: number;
  pollId?: string;
  creatorId?: string;
}): SQL {
  const viewerOption = o.viewerId
    ? sql`(SELECT v.option_id FROM arena_votes v WHERE v.poll_id = ap.id AND v.user_id = ${o.viewerId}::uuid)`
    : sql`NULL::uuid`;
  const onePoll = o.pollId ? sql`AND ap.id = ${o.pollId}::uuid` : sql``;
  const byCreator = o.creatorId
    ? sql`AND ap.creator_id = ${o.creatorId}::uuid`
    : sql``;
  // Ended polls stay listed for a week so people can see results.
  const window = o.pollId
    ? sql``
    : sql`AND ap.ends_at > now() - interval '7 days'`;
  return sql`
    SELECT ap.id, ap.kind, ap.question, ap.is_featured, ap.vote_count,
           ap.ends_at, ap.created_at, (ap.ends_at <= now()) AS has_ended,
           p.id AS creator_id, p.username AS creator_username,
           p.display_name AS creator_display_name, p.avatar_color AS creator_avatar_color,
           ${viewerOption} AS viewer_option_id,
           (
             SELECT json_agg(json_build_object(
               'id', o.id, 'position', o.position, 'label', o.label,
               'vote_count', o.vote_count, 'title', CASE WHEN t.id IS NULL THEN NULL ELSE json_build_object(
                 'title_id', t.id, 'slug', t.slug, 'display_title', coalesce(t.title_english, t.title),
                 'type', t.type, 'year', t.year, 'format', t.format, 'cover_source_url', t.cover_source_url
               ) END
             ) ORDER BY o.position)
             FROM arena_options o
             LEFT JOIN titles t ON t.id = o.title_id
             WHERE o.poll_id = ap.id
           ) AS options
    FROM arena_polls ap
    JOIN profiles p ON p.id = ap.creator_id
    WHERE ap.status = 'open'
      AND p.is_suspended = false
      AND ${notBlockedWith(o.viewerId, sql`ap.creator_id`)}
      AND NOT EXISTS (
        SELECT 1 FROM arena_options o2 JOIN titles t ON t.id = o2.title_id
        WHERE o2.poll_id = ap.id AND NOT (${publishableCheck(o.isDevMode)})
      )
      ${onePoll} ${byCreator} ${window}
    ORDER BY (ap.ends_at > now()) DESC, ap.is_featured DESC, ap.created_at DESC, ap.id DESC
    LIMIT ${o.limit}
  `;
}

/** Locks one open, unexpired poll for a vote. Returns no row otherwise. */
export function buildLockOpenPollQuery(pollId: string): SQL {
  return sql`
    SELECT id FROM arena_polls
    WHERE id = ${pollId}::uuid AND status = 'open' AND ends_at > now()
    FOR UPDATE
  `;
}

/**
 * Casts or changes the viewer's vote. The option must belong to the poll.
 * Returns the stored option id, or no row when the option is foreign.
 */
export function buildUpsertVoteQuery(o: {
  pollId: string;
  optionId: string;
  userId: string;
}): SQL {
  return sql`
    INSERT INTO arena_votes (poll_id, user_id, option_id)
    SELECT ${o.pollId}::uuid, ${o.userId}::uuid, opt.id
    FROM arena_options opt
    WHERE opt.id = ${o.optionId}::uuid AND opt.poll_id = ${o.pollId}::uuid
    ON CONFLICT (poll_id, user_id)
      DO UPDATE SET option_id = EXCLUDED.option_id, updated_at = now()
    RETURNING option_id
  `;
}

/** Recounts option and poll vote totals from arena_votes. */
export function buildRecountPollQuery(pollId: string): SQL {
  return sql`
    WITH opt AS (
      UPDATE arena_options o
      SET vote_count = (SELECT count(*)::int FROM arena_votes v WHERE v.option_id = o.id)
      WHERE o.poll_id = ${pollId}::uuid
      RETURNING o.id
    )
    UPDATE arena_polls
    SET vote_count = (SELECT count(*)::int FROM arena_votes v WHERE v.poll_id = ${pollId}::uuid)
    WHERE id = ${pollId}::uuid
    RETURNING vote_count
  `;
}

/** Titles that most often won finished versus polls (a small leaderboard). */
export function buildArenaChampionsQuery(o: {
  isDevMode: boolean;
  limit: number;
}): SQL {
  return sql`
    WITH ranked AS (
      SELECT o.poll_id, o.title_id, o.vote_count,
             rank() OVER (PARTITION BY o.poll_id ORDER BY o.vote_count DESC) AS rk,
             count(*) OVER (PARTITION BY o.poll_id, o.vote_count) AS tied
      FROM arena_options o
      JOIN arena_polls ap ON ap.id = o.poll_id
      WHERE ap.status = 'open' AND ap.kind = 'titles' AND ap.ends_at <= now() AND ap.vote_count > 0
    )
    SELECT ${titleLiteColumns("t")}, count(*)::int AS wins
    FROM ranked r
    JOIN titles t ON t.id = r.title_id
    WHERE r.rk = 1 AND r.tied = 1 AND ${publishableCheck(o.isDevMode)}
    GROUP BY t.id
    ORDER BY wins DESC, t.id ASC
    LIMIT ${o.limit}
  `;
}
