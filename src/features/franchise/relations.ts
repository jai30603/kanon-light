/**
 * Title relations (drizzle/0039_title_relations.sql): parsing the source's
 * relation lists and the SQL the batch importer writes them with.
 *
 * Pure module with no "@/" imports, so the importer package can import it
 * by relative path and PGlite tests run the exact same SQL.
 */
import { sql, type SQL } from "drizzle-orm";

export type RelationDomain = "screen" | "print";

export interface SourceRelationGroup {
  relation?: string | null;
  entry?: Array<{
    mal_id?: number | null;
    type?: string | null;
    name?: string | null;
  }> | null;
}

export interface ParsedRelation {
  relation: string;
  domain: RelationDomain;
  externalId: string;
  name: string;
}

/** Turns the source's `relations` list into rows, deduplicated. */
export function parseRelations(
  groups: SourceRelationGroup[] | null | undefined
): ParsedRelation[] {
  const out = new Map<string, ParsedRelation>();
  for (const g of groups ?? []) {
    const relation = (g.relation ?? "").trim().slice(0, 40);
    if (!relation) continue;
    for (const e of g.entry ?? []) {
      const kind = (e.type ?? "").toLowerCase();
      if (kind !== "anime" && kind !== "manga") continue;
      if (!Number.isInteger(e.mal_id) || (e.mal_id as number) <= 0) continue;
      const row: ParsedRelation = {
        relation,
        domain: kind === "anime" ? "screen" : "print",
        externalId: String(e.mal_id),
        name: (e.name ?? "").trim().slice(0, 300),
      };
      out.set(`${row.relation}|${row.domain}|${row.externalId}`, row);
    }
  }
  return [...out.values()];
}

/** Days before a title's relations are fetched again. */
export const RELATION_RECHECK_DAYS = 30;

/**
 * Catalog titles whose relations were never fetched, or not for
 * RELATION_RECHECK_DAYS, with the source id to fetch them by. Never-checked
 * titles first, then by source popularity, so the titles people open most
 * get lineage first.
 */
export function buildPendingRelationTitlesQuery(o: {
  limit: number;
  types?: string[];
  recheckDays?: number;
}): SQL {
  const days = Math.max(1, Math.floor(o.recheckDays ?? RELATION_RECHECK_DAYS));
  const typeCond =
    o.types && o.types.length
      ? sql`AND t.type IN (${sql.join(
          o.types.map((x) => sql`${x}`),
          sql`, `
        )})`
      : sql``;
  return sql`
    SELECT p.title_id, p.title, p.type, p.external_id, p.domain
    FROM (
      SELECT DISTINCT ON (t.id)
        t.id AS title_id, t.title, t.type, e.external_id, e.domain,
        t.source_popularity_rank, (c.title_id IS NULL) AS never_checked
      FROM titles t
      JOIN external_ids e ON e.title_id = t.id
        AND e.provider IN ('tenrai', 'jikan')
        AND e.external_id ~ '^[0-9]{1,12}$'
      LEFT JOIN title_relation_checks c ON c.title_id = t.id
      WHERE (c.title_id IS NULL
        OR c.checked_at < now() - make_interval(days => ${days}::int))
        ${typeCond}
      ORDER BY t.id, e.provider
    ) p
    ORDER BY p.never_checked DESC,
      NULLIF(p.source_popularity_rank, 0) ASC NULLS LAST, p.title_id
    LIMIT ${Math.min(Math.max(1, Math.floor(o.limit)), 100000)}`;
}

/** Removes a title's stored relations (run before inserting the fresh list). */
export function buildDeleteRelationsQuery(titleId: string): SQL {
  return sql`DELETE FROM title_relations WHERE title_id = ${titleId}::uuid`;
}

/** Inserts a title's relations. Call only with a non-empty list. */
export function buildInsertRelationsQuery(
  titleId: string,
  rows: ParsedRelation[]
): SQL {
  const values = sql.join(
    rows.map(
      (r) =>
        sql`(${titleId}::uuid, ${r.relation}, ${r.domain}, ${r.externalId}, ${r.name})`
    ),
    sql`, `
  );
  return sql`
    INSERT INTO title_relations
      (title_id, relation, related_domain, related_external_id, related_name)
    VALUES ${values}
    ON CONFLICT DO NOTHING`;
}

/** Records that a title's relations were fetched just now. */
export function buildMarkRelationsCheckedQuery(
  titleId: string,
  count: number
): SQL {
  return sql`
    INSERT INTO title_relation_checks (title_id, checked_at, relation_count)
    VALUES (${titleId}::uuid, now(), ${Math.max(0, Math.floor(count))})
    ON CONFLICT (title_id) DO UPDATE
      SET checked_at = now(), relation_count = EXCLUDED.relation_count`;
}

/** True when migration 0039 has been applied. */
export function buildRelationsTableExistsQuery(): SQL {
  return sql`SELECT to_regclass('public.title_relations') IS NOT NULL AS ok`;
}
