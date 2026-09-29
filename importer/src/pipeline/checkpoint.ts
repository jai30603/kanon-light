import { eq, and, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "@/db/schema";

export interface CheckpointData {
  page: number;
  lastExternalId?: string;
  totalProcessed?: number;
  totalSucceeded?: number;
  totalFailed?: number;
  totalSkipped?: number;
}

export async function getCheckpoint(
  db: PostgresJsDatabase<typeof schema>,
  source: string,
  operation: string
): Promise<CheckpointData | null> {
  const [row] = await db
    .select()
    .from(schema.checkpoints)
    .where(
      and(
        eq(schema.checkpoints.source, source),
        eq(schema.checkpoints.operation, operation)
      )
    )
    .limit(1);

  if (!row) return null;

  return {
    page: row.lastPage,
    lastExternalId: row.lastExternalId ?? undefined,
  };
}

export async function saveCheckpoint(
  db: PostgresJsDatabase<typeof schema>,
  source: string,
  operation: string,
  data: CheckpointData
): Promise<void> {
  await db
    .insert(schema.checkpoints)
    .values({
      source,
      operation,
      lastPage: data.page,
      lastExternalId: data.lastExternalId ?? null,
      updatedAt: sql`now()`,
    })
    .onConflictDoUpdate({
      target: [schema.checkpoints.source, schema.checkpoints.operation],
      set: {
        lastPage: data.page,
        lastExternalId: data.lastExternalId ?? null,
        updatedAt: sql`now()`,
      },
    });
}

export async function clearCheckpoint(
  db: PostgresJsDatabase<typeof schema>,
  source: string,
  operation: string
): Promise<void> {
  await db
    .delete(schema.checkpoints)
    .where(
      and(
        eq(schema.checkpoints.source, source),
        eq(schema.checkpoints.operation, operation)
      )
    );
}
