import "server-only";
import type { Title } from "@/lib/types";
import { logger } from "@/lib/logger";
import { queryRows } from "@/features/platform/run";
import {
  isDevUnpublishedMode,
  listTitlesByIdsInOrder,
} from "@/features/catalog/queries";
import { buildFranchiseQuery } from "./sql";
import { relationLabel } from "./labels";

export interface FranchiseEntry {
  title: Title;
  /** How this title relates to the one being viewed, when directly linked. */
  relation: string | null;
  isCurrent: boolean;
}

/**
 * The franchise around a title, ordered by type then release order. Returns
 * [] when only the title itself is found, or before 0039 is applied.
 */
export async function getFranchise(titleId: string): Promise<FranchiseEntry[]> {
  try {
    const rows = await queryRows<{
      title_id: string;
      relation: string | null;
      inverse: boolean;
    }>(buildFranchiseQuery({ titleId, isDevMode: isDevUnpublishedMode() }));
    if (rows.length < 2) return [];
    const titles = await listTitlesByIdsInOrder(rows.map((r) => r.title_id));
    const byId = new Map(rows.map((r) => [r.title_id, r]));
    return titles.map((t) => {
      const row = byId.get(t.id);
      return {
        title: t,
        relation: row?.relation
          ? relationLabel(row.relation, Boolean(row.inverse))
          : null,
        isCurrent: t.id === titleId,
      };
    });
  } catch (err) {
    logger.warn("franchise", "Franchise unavailable", err);
    return [];
  }
}
