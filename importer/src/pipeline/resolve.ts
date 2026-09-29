import { eq, and, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "@/db/schema";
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

/**
 * Resolve an incoming normalized entity against existing canonical titles.
 *
 * Rules:
 * 1. Exact provider + externalId match -> EXACT_UPDATE (update metadata and provenance)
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

  // 1. Check for exact provider + external_id match
  const existingExternal = await db
    .select({ titleId: schema.externalIds.titleId })
    .from(schema.externalIds)
    .where(
      and(
        eq(schema.externalIds.provider, provider),
        eq(schema.externalIds.externalId, externalId)
      )
    )
    .limit(1);

  if (existingExternal.length > 0) {
    return {
      type: "EXACT_UPDATE",
      titleId: existingExternal[0].titleId,
    };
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
