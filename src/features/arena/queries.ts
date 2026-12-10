import "server-only";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { queryRows } from "@/features/platform/run";
import {
  mapTitleLite,
  type TitleLite,
  type TitleLiteRow,
} from "@/features/platform/title-lite";
import { logger } from "@/lib/logger";
import { mapArenaPollRow, type ArenaPoll, type ArenaPollRow } from "./map";
import { buildArenaChampionsQuery, buildArenaPollsQuery } from "./sql";

export async function getArenaPolls(
  viewerId: string | null,
  opts: { limit?: number; creatorId?: string } = {}
): Promise<ArenaPoll[]> {
  try {
    const rows = await queryRows<ArenaPollRow>(
      buildArenaPollsQuery({
        viewerId,
        isDevMode: isDevUnpublishedMode(),
        limit: Math.min(Math.max(opts.limit ?? 30, 1), 60),
        creatorId: opts.creatorId,
      })
    );
    return rows.map((r) => mapArenaPollRow(r, viewerId));
  } catch (err) {
    logger.warn("arena.getArenaPolls failed", err);
    return [];
  }
}

export async function getArenaPoll(
  pollId: string,
  viewerId: string | null
): Promise<ArenaPoll | null> {
  try {
    const rows = await queryRows<ArenaPollRow>(
      buildArenaPollsQuery({
        viewerId,
        isDevMode: isDevUnpublishedMode(),
        limit: 1,
        pollId,
      })
    );
    return rows[0] ? mapArenaPollRow(rows[0], viewerId) : null;
  } catch (err) {
    logger.warn("arena.getArenaPoll failed", err);
    return null;
  }
}

export async function getArenaChampions(
  limit = 6
): Promise<Array<{ title: TitleLite; wins: number }>> {
  try {
    const rows = await queryRows<TitleLiteRow & { wins: number }>(
      buildArenaChampionsQuery({ isDevMode: isDevUnpublishedMode(), limit })
    );
    return rows.map((r) => ({ title: mapTitleLite(r), wins: Number(r.wins) }));
  } catch (err) {
    logger.warn("arena.getArenaChampions failed", err);
    return [];
  }
}
