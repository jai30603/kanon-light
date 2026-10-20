import { eq, and, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { schema } from "../db";
import type { NormalizedTitle } from "./normalize";

export type ResolutionAction =
  | { type: "EXACT_UPDATE"; titleId: string }
  | { type: "FUZZY_MATCH"; titleId: string; reason: string }
  | { type: "AMBIGUOUS"; reviewQueueId?: string; reason: string }
  | { type: "CREATE_NEW" };

export interface ResolveInput {
  normalized: NormalizedTitle;
  provider: string;
  externalId: string;
}

export type CatalogDomain = "screen" | "print";

export function getCatalogDomain(type: string): CatalogDomain {
  return type === "anime" ? "screen" : "print";
}

/**
 * Resolve an incoming normalized entity against existing canonical titles.
 *
 * Rules:
 * 1. Exact provider + externalId match within the same domain (screen = anime, print = manga/manhwa/novel) -> EXACT_UPDATE
 * 1b. Counterpart MAL provider match (tenrai <-> jikan) within the same domain -> EXACT_UPDATE
 * 2. Same type + normalized_title + year ± 1:
 *    - If exactly 1 match found -> FUZZY_MATCH (link external_id to existing title)
 *    - If multiple matches found -> AMBIGUOUS (add to review_queue, do NOT merge automatically)
 * 3. Otherwise -> CREATE_NEW
 */
export async function resolveTitle(
  db: PostgresJsDatabase<typeof schema>,
  input: ResolveInput
): Promise<ResolutionAction> {
  const { normalized, provider, externalId } = input;
  const incomingDomain = getCatalogDomain(normalized.type);

  // 1. Check for exact provider + external_id match within the same domain
  const existingExternal = await db
    .select({
      titleId: schema.externalIds.titleId,
      type: schema.titles.type,
      domain: schema.externalIds.domain,
    })
    .from(schema.externalIds)
    .innerJoin(schema.titles, eq(schema.externalIds.titleId, schema.titles.id))
    .where(
      and(
        eq(schema.externalIds.provider, provider),
        eq(schema.externalIds.externalId, externalId),
        eq(schema.externalIds.domain, incomingDomain)
      )
    )
    .limit(5);

  const matched = existingExternal.find(
    (m) => (m.domain ?? getCatalogDomain(m.type)) === incomingDomain
  );

  if (matched) {
    return {
      type: "EXACT_UPDATE",
      titleId: matched.titleId,
    };
  }

  // 1b. Check cross-source MAL ID match between tenrai and jikan within same domain
  if (provider === "tenrai" || provider === "jikan") {
    const counterpartProvider = provider === "tenrai" ? "jikan" : "tenrai";
    const counterpartMatches = await db
      .select({
        titleId: schema.externalIds.titleId,
        type: schema.titles.type,
        domain: schema.externalIds.domain,
      })
      .from(schema.externalIds)
      .innerJoin(
        schema.titles,
        eq(schema.externalIds.titleId, schema.titles.id)
      )
      .where(
        and(
          eq(schema.externalIds.provider, counterpartProvider),
          eq(schema.externalIds.externalId, externalId),
          eq(schema.externalIds.domain, incomingDomain)
        )
      )
      .limit(5);

    const counterpartMatched = counterpartMatches.find(
      (m) => (m.domain ?? getCatalogDomain(m.type)) === incomingDomain
    );

    if (counterpartMatched) {
      return {
        type: "EXACT_UPDATE",
        titleId: counterpartMatched.titleId,
      };
    }
  }

  // 2. Fuzzy match by type + normalized_title + year (+/- 1)
  if (normalized.normalizedTitle) {
    const conditions = [
      eq(schema.titles.type, normalized.type),
      eq(schema.titles.normalizedTitle, normalized.normalizedTitle),
    ];

    if (normalized.year !== null) {
      conditions.push(
        sql`${schema.titles.year} >= ${normalized.year - 1} AND ${schema.titles.year} <= ${normalized.year + 1}`
      );
    }

    const candidateMatches = await db
      .select({
        id: schema.titles.id,
        title: schema.titles.title,
        year: schema.titles.year,
        slug: schema.titles.slug,
      })
      .from(schema.titles)
      .where(and(...conditions))
      .limit(5);

    if (candidateMatches.length === 1) {
      return {
        type: "FUZZY_MATCH",
        titleId: candidateMatches[0].id,
        reason: `Matched title "${candidateMatches[0].title}" (${candidateMatches[0].year}) via normalized title '${normalized.normalizedTitle}'`,
      };
    }

    if (candidateMatches.length > 1) {
      // Ambiguous candidate match - queue for human review
      return {
        type: "AMBIGUOUS",
        reason: `Found ${candidateMatches.length} candidate matches for "${normalized.title}" (${normalized.year}): ${candidateMatches.map((c) => c.slug).join(", ")}`,
      };
    }
  }

  // 3. Fallback: Create brand new title
  return { type: "CREATE_NEW" };
}
