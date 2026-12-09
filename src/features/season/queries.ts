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
  buildAiringScheduleQuery,
  buildEpisodeStatsQuery,
  buildEpisodeThreadQuery,
  buildSeasonTitlesQuery,
  type SeasonName,
} from "./sql";

async function safe<T>(
  label: string,
  fn: () => Promise<T>,
  fallback: T
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    logger.warn(`season.${label} failed`, err);
    return fallback;
  }
}

export interface BroadcastSlot {
  dayOfWeek: number;
  timeLocal: string | null;
  timeZone: string;
}

export interface SeasonTitle {
  title: TitleLite;
  episodes: number | null;
  airingStatus: string;
  verdicts: number;
  viewerStatus: string | null;
  slot: BroadcastSlot | null;
}

type SlotRow = {
  day_of_week: number | null;
  time_local: string | null;
  timezone: string | null;
};

function mapSlot(r: SlotRow): BroadcastSlot | null {
  if (r.day_of_week === null || r.day_of_week === undefined) return null;
  return {
    dayOfWeek: Number(r.day_of_week),
    timeLocal: r.time_local,
    timeZone: r.timezone || "Asia/Tokyo",
  };
}

export async function getSeasonTitles(
  season: SeasonName,
  year: number,
  viewerId: string | null
): Promise<SeasonTitle[]> {
  return safe(
    "seasonTitles",
    async () => {
      const rows = await queryRows<
        TitleLiteRow &
          SlotRow & {
            airing_status: string;
            episodes: number | null;
            verdicts: number;
            viewer_status: string | null;
          }
      >(
        buildSeasonTitlesQuery({
          season,
          year,
          limit: 120,
          isDevMode: isDevUnpublishedMode(),
          viewerId,
        })
      );
      return rows.map((r) => ({
        title: mapTitleLite(r),
        episodes: r.episodes === null ? null : Number(r.episodes),
        airingStatus: r.airing_status,
        verdicts: Number(r.verdicts),
        viewerStatus: r.viewer_status,
        slot: mapSlot(r),
      }));
    },
    []
  );
}

export interface ScheduleItem {
  title: TitleLite;
  episodes: number | null;
  slot: BroadcastSlot;
  viewerStatus: string | null;
}

export async function getAiringSchedule(
  viewerId: string | null
): Promise<ScheduleItem[]> {
  return safe(
    "airingSchedule",
    async () => {
      const rows = await queryRows<
        TitleLiteRow &
          SlotRow & { episodes: number | null; viewer_status: string | null }
      >(
        buildAiringScheduleQuery({
          isDevMode: isDevUnpublishedMode(),
          viewerId,
          limit: 300,
        })
      );
      return rows.flatMap((r) => {
        const slot = mapSlot(r);
        return slot
          ? [
              {
                title: mapTitleLite(r),
                episodes: r.episodes === null ? null : Number(r.episodes),
                slot,
                viewerStatus: r.viewer_status,
              },
            ]
          : [];
      });
    },
    []
  );
}

export interface EpisodeStat {
  episode: number;
  checkins: number;
  viewerChecked: boolean;
  comments: number;
}

export async function getEpisodeStats(
  titleId: string,
  viewerId: string | null
): Promise<EpisodeStat[]> {
  return safe(
    "episodeStats",
    async () => {
      const rows = await queryRows<{
        episode: number;
        checkins: number;
        viewer_checked: boolean;
        comments: number;
      }>(buildEpisodeStatsQuery(titleId, viewerId));
      return rows.map((r) => ({
        episode: Number(r.episode),
        checkins: Number(r.checkins),
        viewerChecked: Boolean(r.viewer_checked),
        comments: Number(r.comments),
      }));
    },
    []
  );
}

export interface EpisodeComment {
  id: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  userId: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
}

export async function getEpisodeThread(
  titleId: string,
  episode: number,
  viewerId: string | null
): Promise<EpisodeComment[]> {
  return safe(
    "episodeThread",
    async () => {
      const rows = await queryRows<{
        id: string;
        parent_id: string | null;
        body: string;
        created_at: string | Date;
        user_id: string;
        username: string;
        display_name: string | null;
        avatar_color: string;
      }>(buildEpisodeThreadQuery(titleId, episode, viewerId, 300));
      return rows.map((r) => ({
        id: r.id,
        parentId: r.parent_id,
        body: r.body,
        createdAt: new Date(r.created_at).toISOString(),
        userId: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarColor: r.avatar_color,
      }));
    },
    []
  );
}
