import { fetchWithRetry, type FetchOptions } from "./base";
import type { SourceRelationGroup } from "../../../src/features/franchise/relations";

/**
 * Fetches a title's relation list (Sequel, Prequel, Adaptation, ...).
 * Tries the dedicated `/relations` endpoint first, then falls back to the
 * `/full` record, which also carries `relations`. Throws if both fail.
 */
export async function fetchRelationGroups(
  baseUrl: string,
  kind: "anime" | "manga",
  id: number,
  options: FetchOptions
): Promise<SourceRelationGroup[]> {
  try {
    const res = await fetchWithRetry<{ data?: SourceRelationGroup[] }>(
      `${baseUrl}/${kind}/${id}/relations`,
      options
    );
    if (Array.isArray(res?.data)) return res.data;
  } catch {
    // Fall through to the full record.
  }
  const full = await fetchWithRetry<{
    data?: { relations?: SourceRelationGroup[] };
  }>(`${baseUrl}/${kind}/${id}/full`, options);
  if (!full?.data) throw new Error(`No ${kind} ${id} record`);
  return Array.isArray(full.data.relations) ? full.data.relations : [];
}
