import "server-only";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { queryRows } from "@/features/platform/run";
import {
  mapTitleLite,
  type TitleLite,
  type TitleLiteRow,
} from "@/features/platform/title-lite";
import { logger } from "@/lib/logger";
import type { MediaType } from "@/lib/types";
import {
  STUDIO_PAGE_SIZE,
  buildStudioQuery,
  buildStudioTitlesQuery,
} from "./sql";

export interface StudioSummary {
  id: string;
  slug: string;
  name: string;
  total: number;
  byType: Partial<Record<MediaType, number>>;
}

/** Studio header data, or null when unknown, empty or on a database error. */
export async function getStudio(slug: string): Promise<StudioSummary | null> {
  try {
    const rows = await queryRows<{
      id: string;
      slug: string;
      name: string;
      type: MediaType;
      titles: number;
    }>(buildStudioQuery({ slug, isDevMode: isDevUnpublishedMode() }));
    if (rows.length === 0) return null;
    const byType: Partial<Record<MediaType, number>> = {};
    let total = 0;
    for (const r of rows) {
      const n = Number(r.titles);
      byType[r.type] = n;
      total += n;
    }
    return {
      id: rows[0].id,
      slug: rows[0].slug,
      name: rows[0].name,
      total,
      byType,
    };
  } catch (err) {
    logger.warn("studios.getStudio failed", err);
    return null;
  }
}

export interface StudioTitlesPage {
  titles: TitleLite[];
  hasMore: boolean;
}

export async function getStudioTitles(
  studioId: string,
  page: number,
  type?: MediaType
): Promise<StudioTitlesPage> {
  try {
    const rows = await queryRows<TitleLiteRow>(
      buildStudioTitlesQuery({
        studioId,
        page,
        type,
        isDevMode: isDevUnpublishedMode(),
      })
    );
    return {
      titles: rows.slice(0, STUDIO_PAGE_SIZE).map(mapTitleLite),
      hasMore: rows.length > STUDIO_PAGE_SIZE,
    };
  } catch (err) {
    logger.warn("studios.getStudioTitles failed", err);
    return { titles: [], hasMore: false };
  }
}
