/**
 * Franchise lineage query (drizzle/0039_title_relations.sql).
 * Pure module: no database access, so PGlite tests run the exact same SQL.
 */
import { sql, type SQL } from "drizzle-orm";
import { publishableCheck } from "@/features/platform/title-lite";

/**
 * Links that keep you inside one story. "Spin-Off", "Alternative Setting",
 * "Character" and "Other" are left out: they join separate franchises
 * (a shared character, a crossover) into one huge cluster.
 */
export const LINEAGE_RELATIONS = [
  "Sequel",
  "Prequel",
  "Parent Story",
  "Side Story",
  "Full Story",
  "Summary",
  "Alternative Version",
  "Adaptation",
] as const;

/** Promo clips never count as part of a franchise. */
const PROMO_FORMATS = ["music", "pv", "cm"];

/**
 * Every visible title linked to this one through lineage links, in either
 * direction and any number of steps (the walk stops when no new titles turn
 * up; UNION keeps it from looping). Ordered by type, then release order.
 * `relation` is the direct link from this title, when there is one; links
 * the other title lists are reported from that title's side ("inverse").
 */
export function buildFranchiseQuery(o: {
  titleId: string;
  isDevMode: boolean;
  limit?: number;
}): SQL {
  const relations = sql.join(
    LINEAGE_RELATIONS.map((r) => sql`${r}`),
    sql`, `
  );
  const promos = sql.join(
    PROMO_FORMATS.map((f) => sql`${f}`),
    sql`, `
  );
  const limit = Math.min(Math.max(1, Math.floor(o.limit ?? 60)), 120);
  // Links one title has, as (other title, relation, inverse). Each step only
  // reads that title's own rows through indexes: title_relations' primary
  // key, external_ids(title_id), and the two (domain, external_id) indexes.
  const linksOf = (id: SQL) => sql`
    SELECT e.title_id AS other, r.relation, false AS inverse
    FROM title_relations r
    JOIN external_ids e
      ON e.domain = r.related_domain
     AND e.external_id = r.related_external_id
     AND e.provider IN ('tenrai', 'jikan')
    WHERE r.title_id = ${id} AND r.relation IN (${relations})
    UNION ALL
    SELECT r.title_id, r.relation, true
    FROM external_ids me
    JOIN title_relations r
      ON r.related_domain = me.domain
     AND r.related_external_id = me.external_id
    WHERE me.title_id = ${id}
      AND me.provider IN ('tenrai', 'jikan')
      AND r.relation IN (${relations})`;
  const self = sql`${o.titleId}::uuid`;
  return sql`
    WITH RECURSIVE walk(id) AS (
      SELECT ${self}
      UNION
      SELECT l.other
      FROM walk w
      CROSS JOIN LATERAL (${linksOf(sql`w.id`)}) l
      WHERE l.other <> w.id
    ),
    direct AS (
      SELECT DISTINCT ON (other) other, relation, inverse
      FROM (${linksOf(self)}) d
      ORDER BY other, inverse, relation
    )
    SELECT t.id AS title_id, d.relation, coalesce(d.inverse, false) AS inverse
    FROM walk w
    JOIN titles t ON t.id = w.id
    LEFT JOIN direct d ON d.other = t.id
    WHERE ${publishableCheck(o.isDevMode)}
      AND coalesce(lower(t.format), '') NOT IN (${promos})
    ORDER BY
      CASE t.type WHEN 'anime' THEN 1 WHEN 'manga' THEN 2 WHEN 'manhwa' THEN 3
        WHEN 'novel' THEN 4 ELSE 5 END,
      t.year ASC NULLS LAST,
      CASE lower(coalesce(t.season, ''))
        WHEN 'winter' THEN 1 WHEN 'spring' THEN 2 WHEN 'summer' THEN 3
        WHEN 'fall' THEN 4 ELSE 5 END,
      t.id
    LIMIT ${limit}`;
}
