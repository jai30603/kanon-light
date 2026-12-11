import "server-only";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { logger } from "@/lib/logger";
import { queryRows } from "@/features/platform/run";
import { buildInterestCountsQuery, buildMostFiredIdsQuery } from "./sql";

export interface InterestState {
  total: number;
  mine: boolean;
}

/**
 * Fire totals for these titles and whether the viewer fired each. Titles
 * with no fires are left out. Fails soft to {} (e.g. before 0038 is applied).
 */
export async function getInterestStates(
  titleIds: string[],
  viewerId: string | null
): Promise<Record<string, InterestState>> {
  if (titleIds.length === 0) return {};
  try {
    const rows = await queryRows<{
      title_id: string;
      total: number;
      mine: boolean | null;
    }>(buildInterestCountsQuery({ titleIds, viewerId }));
    return Object.fromEntries(
      rows.map((r) => [
        r.title_id,
        { total: Number(r.total), mine: r.mine === true },
      ])
    );
  } catch (err) {
    logger.warn("interest", "Interest counts unavailable", err);
    return {};
  }
}

/** Most fired upcoming titles, this week first. Fails soft to []. */
export async function listMostFired(
  limit: number
): Promise<{ title_id: string; total: number; recent: number }[]> {
  try {
    return await queryRows(
      buildMostFiredIdsQuery({ limit, isDevMode: isDevUnpublishedMode() })
    );
  } catch (err) {
    logger.warn("interest", "Most fired titles unavailable", err);
    return [];
  }
}
