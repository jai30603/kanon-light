/**
 * Admin growth stats: one read-only aggregate statement, no personal data
 * (counts only). Pure module (PGlite-tested).
 */
import { sql, type SQL } from "drizzle-orm";

export interface GrowthRow {
  members_total: number;
  members_7d: number;
  members_30d: number;
  active_7d: number;
  active_30d: number;
  ratings_7d: number;
  reviews_7d: number;
  posts_7d: number;
  checkins_7d: number;
  arena_votes_7d: number;
  club_posts_7d: number;
  tier_lists_7d: number;
  signups_by_day: Array<{ day: string; n: number }> | string | null;
}

/** "Active" = rated, reviewed or posted in the window. Suspended excluded. */
export function buildGrowthQuery(): SQL {
  const since = (days: number) =>
    sql`now() - ${sql.raw(`interval '${days} days'`)}`;
  const active = (days: number) => sql`(
    SELECT count(DISTINCT a.user_id)::int FROM (
      SELECT user_id FROM ratings WHERE updated_at >= ${since(days)}
      UNION ALL SELECT user_id FROM reviews WHERE created_at >= ${since(days)}
      UNION ALL SELECT user_id FROM posts WHERE created_at >= ${since(days)} AND user_id IS NOT NULL
    ) a JOIN profiles p ON p.id = a.user_id AND p.is_suspended = false
  )`;
  const count7 = (table: string) =>
    sql`(SELECT count(*)::int FROM ${sql.raw(table)} WHERE created_at >= ${since(7)})`;
  return sql`
    SELECT
      (SELECT count(*)::int FROM profiles) AS members_total,
      (SELECT count(*)::int FROM profiles WHERE created_at >= ${since(7)}) AS members_7d,
      (SELECT count(*)::int FROM profiles WHERE created_at >= ${since(30)}) AS members_30d,
      ${active(7)} AS active_7d,
      ${active(30)} AS active_30d,
      ${count7("ratings")} AS ratings_7d,
      ${count7("reviews")} AS reviews_7d,
      ${count7("posts")} AS posts_7d,
      ${count7("episode_checkins")} AS checkins_7d,
      ${count7("arena_votes")} AS arena_votes_7d,
      ${count7("club_posts")} AS club_posts_7d,
      ${count7("tier_lists")} AS tier_lists_7d,
      (
        SELECT json_agg(json_build_object('day', d.day, 'n', d.n) ORDER BY d.day)
        FROM (
          SELECT to_char(g.day, 'YYYY-MM-DD') AS day,
                 (SELECT count(*)::int FROM profiles p
                  WHERE p.created_at >= g.day AND p.created_at < g.day + interval '1 day') AS n
          FROM generate_series(
            date_trunc('day', now() AT TIME ZONE 'UTC') - interval '13 days',
            date_trunc('day', now() AT TIME ZONE 'UTC'),
            interval '1 day'
          ) AS g(day)
        ) d
      ) AS signups_by_day
  `;
}

/** Parses the 14-day series whatever the driver returns. */
export function parseSignupSeries(
  raw: GrowthRow["signups_by_day"]
): Array<{ day: string; n: number }> {
  const arr = typeof raw === "string" ? JSON.parse(raw) : (raw ?? []);
  return (arr as Array<{ day: string; n: number }>).map((d) => ({
    day: String(d.day),
    n: Number(d.n) || 0,
  }));
}
