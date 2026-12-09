import "server-only";
import type { SQL } from "drizzle-orm";
import { db } from "@/db";

type Executor = Pick<typeof db, "execute">;

/** Executes raw SQL and returns its rows as an array, whatever the driver shape. */
export async function queryRows<T>(
  query: SQL,
  executor: Executor = db
): Promise<T[]> {
  const res = await executor.execute(query);
  if (Array.isArray(res)) return res as unknown as T[];
  const rows = (res as { rows?: unknown[] }).rows;
  return (Array.isArray(rows) ? rows : []) as T[];
}
