import "server-only";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { queryRows } from "@/features/platform/run";
import {
  mapTitleLite,
  type TitleLite,
  type TitleLiteRow,
} from "@/features/platform/title-lite";
import { logger } from "@/lib/logger";
import {
  buildActiveVibesQuery,
  buildMoodCountsQuery,
  buildVibeTitlesQuery,
} from "./sql";

export interface VibeItem {
  userId: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  mood: string;
  note: string | null;
  areaLabel: string | null;
  createdAt: string;
  expiresAt: string;
  isFollowed: boolean;
  isViewer: boolean;
  title: TitleLite | null;
}

type VibeRow = Omit<TitleLiteRow, "title_id"> & {
  title_id: string | null;
  user_id: string;
  mood: string;
  note: string | null;
  area_label: string | null;
  created_at: string | Date;
  expires_at: string | Date;
  username: string;
  display_name: string | null;
  avatar_color: string;
  closeness: number;
};

const iso = (v: string | Date) => new Date(v).toISOString();

export async function getActiveVibes(
  viewerId: string | null,
  opts: { mood?: string | null; limit?: number } = {}
): Promise<VibeItem[]> {
  try {
    const rows = await queryRows<VibeRow>(
      buildActiveVibesQuery({
        viewerId,
        isDevMode: isDevUnpublishedMode(),
        limit: Math.min(Math.max(opts.limit ?? 60, 1), 100),
        mood: opts.mood ?? null,
      })
    );
    return rows.map((r) => ({
      userId: r.user_id,
      username: r.username,
      displayName: r.display_name,
      avatarColor: r.avatar_color,
      mood: r.mood,
      note: r.note,
      areaLabel: r.area_label,
      createdAt: iso(r.created_at),
      expiresAt: iso(r.expires_at),
      isViewer: Number(r.closeness) === 0,
      isFollowed: Number(r.closeness) === 1,
      title: r.title_id ? mapTitleLite(r as TitleLiteRow) : null,
    }));
  } catch (err) {
    logger.warn("vibe.getActiveVibes failed", err);
    return [];
  }
}

export async function getVibeTitles(
  limit = 8
): Promise<Array<{ title: TitleLite; vibing: number }>> {
  try {
    const rows = await queryRows<TitleLiteRow & { vibing: number }>(
      buildVibeTitlesQuery({ isDevMode: isDevUnpublishedMode(), limit })
    );
    return rows.map((r) => ({
      title: mapTitleLite(r),
      vibing: Number(r.vibing),
    }));
  } catch (err) {
    logger.warn("vibe.getVibeTitles failed", err);
    return [];
  }
}

export async function getMoodCounts(): Promise<Record<string, number>> {
  try {
    const rows = await queryRows<{ mood: string; n: number }>(
      buildMoodCountsQuery()
    );
    return Object.fromEntries(rows.map((r) => [r.mood, Number(r.n)]));
  } catch (err) {
    logger.warn("vibe.getMoodCounts failed", err);
    return {};
  }
}
