import { eq, sql, type SQL, and } from "drizzle-orm";
import * as schema from "@/db/schema";

export interface BuildTasteEligibilityOptions {
  viewerId: string;
}

/**
 * Builds the canonical SQL condition for candidate users who may appear
 * in a viewer's Taste Circle results.
 *
 * Strict invariants (applied on EVERY read and never cached):
 * 1. Not self (cannot match with oneself)
 * 2. Not suspended (suspended accounts are hidden from discovery)
 * 3. Not private (private accounts are excluded from Taste Circle discovery)
 * 4. Not opted out (taste_circle_opt_out must be false)
 * 5. Symmetric block check: neither viewer blocks candidate, nor candidate blocks viewer
 */
export function buildTasteEligibilityCondition(
  options: BuildTasteEligibilityOptions
): SQL {
  const { viewerId } = options;

  const notSelf = sql`${schema.profiles.id} != ${viewerId}::uuid`;
  const notSuspended = eq(schema.profiles.isSuspended, false);
  const notPrivate = eq(schema.profiles.isPrivate, false);
  const notOptedOut = eq(schema.profiles.tasteCircleOptOut, false);

  const blockCheck = sql`NOT EXISTS (
    SELECT 1 FROM ${schema.blocks}
    WHERE (${schema.blocks.blockerId} = ${viewerId}::uuid AND ${schema.blocks.blockedId} = ${schema.profiles.id})
       OR (${schema.blocks.blockerId} = ${schema.profiles.id} AND ${schema.blocks.blockedId} = ${viewerId}::uuid)
  )`;

  return and(notSelf, notSuspended, notPrivate, notOptedOut, blockCheck)!;
}

