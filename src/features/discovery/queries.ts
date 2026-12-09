import "server-only";
import { sql } from "drizzle-orm";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { queryRows } from "@/features/platform/run";
import {
  mapTitleLite,
  meanVerdictToScore,
  type TitleLite,
  type TitleLiteRow,
} from "@/features/platform/title-lite";
import { logger } from "@/lib/logger";
import type { MediaType } from "@/lib/types";
import {
  buildChartQuery,
  buildCollectionsWithTitleQuery,
  buildContinueQuery,
  buildFollowedVerdictsQuery,
  buildForYouQuery,
  buildFreshVerdictsQuery,
  buildFriendsWatchingQuery,
  buildGenreFallbackQuery,
  buildRightNowQuery,
  buildVerdictBreakdownQuery,
  type ChartWindow,
} from "./sql";

/** Every Discovery read fails soft: a broken query shows an empty section. */
async function safe<T>(
  label: string,
  fn: () => Promise<T>,
  fallback: T
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    logger.warn(`discovery.${label} failed`, err);
    return fallback;
  }
}

export interface ChartEntry {
  rank: number;
  title: TitleLite;
  votes: number;
  topVotes: number;
  score: number;
}

export async function getChart(
  window: ChartWindow,
  type?: MediaType,
  limit = 50
): Promise<ChartEntry[]> {
  return safe(
    "chart",
    async () => {
      const rows = await queryRows<
        TitleLiteRow & { votes: number; top_votes: number; mean_weight: number }
      >(
        buildChartQuery({
          window,
          type,
          limit,
          isDevMode: isDevUnpublishedMode(),
          minVotes: window === "week" ? 2 : 3,
        })
      );
      return rows.map((r, i) => ({
        rank: i + 1,
        title: mapTitleLite(r),
        votes: Number(r.votes),
        topVotes: Number(r.top_votes),
        score: meanVerdictToScore(Number(r.mean_weight) + 1),
      }));
    },
    []
  );
}

export interface ForYouItem {
  title: TitleLite;
  /** Members with matching taste who loved it; 0 for genre picks. */
  recommenders: number;
  reason: "taste" | "genre";
}

export async function getForYou(
  viewerId: string,
  limit = 24
): Promise<ForYouItem[]> {
  return safe(
    "forYou",
    async () => {
      const isDevMode = isDevUnpublishedMode();
      const taste = await queryRows<TitleLiteRow & { recommenders: number }>(
        buildForYouQuery(viewerId, { limit, isDevMode })
      );
      const items: ForYouItem[] = taste.map((r) => ({
        title: mapTitleLite(r),
        recommenders: Number(r.recommenders),
        reason: "taste",
      }));
      if (items.length < limit) {
        const genre = await queryRows<TitleLiteRow>(
          buildGenreFallbackQuery(viewerId, {
            limit: limit - items.length,
            isDevMode,
            excludeIds: items.map((i) => i.title.id),
          })
        );
        for (const r of genre) {
          items.push({
            title: mapTitleLite(r),
            recommenders: 0,
            reason: "genre",
          });
        }
      }
      return items;
    },
    []
  );
}

export interface MemberVerdict {
  userId: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  verdict: number;
}

interface MemberRow {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_color: string;
  verdict: number;
}

function mapMember(r: MemberRow): MemberVerdict {
  return {
    userId: r.user_id,
    username: r.username,
    displayName: r.display_name,
    avatarColor: r.avatar_color,
    verdict: Number(r.verdict),
  };
}

export async function getFollowedVerdicts(
  viewerId: string,
  titleId: string,
  limit = 12
): Promise<MemberVerdict[]> {
  return safe(
    "followedVerdicts",
    async () =>
      (
        await queryRows<MemberRow>(
          buildFollowedVerdictsQuery(viewerId, titleId, limit)
        )
      ).map(mapMember),
    []
  );
}

export interface CollectionMention {
  id: string;
  name: string;
  likeCount: number;
  itemCount: number;
  username: string;
}

export async function getCollectionsWithTitle(
  titleId: string,
  viewerId: string | null,
  limit = 6
): Promise<CollectionMention[]> {
  return safe(
    "collectionsWithTitle",
    async () => {
      const rows = await queryRows<{
        id: string;
        name: string;
        like_count: number;
        item_count: number;
        username: string;
      }>(buildCollectionsWithTitleQuery(titleId, limit, viewerId));
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        likeCount: Number(r.like_count),
        itemCount: Number(r.item_count),
        username: r.username,
      }));
    },
    []
  );
}

export interface ProgressItem {
  title: TitleLite;
  progress: number | null;
  total: number | null;
}

type ProgressRow = TitleLiteRow & {
  progress: number | null;
  episodes: number | null;
  chapters: number | null;
};

function mapProgress(r: ProgressRow): ProgressItem {
  const total = r.type === "anime" ? r.episodes : r.chapters;
  return {
    title: mapTitleLite(r),
    progress: r.progress === null ? null : Number(r.progress),
    total: total === null || total === undefined ? null : Number(total),
  };
}

export async function getContinueWatching(
  viewerId: string,
  limit = 12
): Promise<ProgressItem[]> {
  return safe(
    "continue",
    async () =>
      (
        await queryRows<ProgressRow>(
          buildContinueQuery(viewerId, {
            limit,
            isDevMode: isDevUnpublishedMode(),
          })
        )
      ).map(mapProgress),
    []
  );
}

export async function getRightNow(
  userId: string,
  limit = 4
): Promise<ProgressItem[]> {
  return safe(
    "rightNow",
    async () =>
      (
        await queryRows<ProgressRow>(
          buildRightNowQuery(userId, {
            limit,
            isDevMode: isDevUnpublishedMode(),
          })
        )
      ).map(mapProgress),
    []
  );
}

export interface FreshVerdict extends MemberVerdict {
  title: TitleLite;
  at: string;
}

export async function getFreshVerdicts(
  viewerId: string,
  limit = 12
): Promise<FreshVerdict[]> {
  return safe(
    "freshVerdicts",
    async () => {
      const rows = await queryRows<
        TitleLiteRow & MemberRow & { updated_at: string | Date }
      >(
        buildFreshVerdictsQuery(viewerId, {
          limit,
          isDevMode: isDevUnpublishedMode(),
        })
      );
      return rows.map((r) => ({
        ...mapMember(r),
        title: mapTitleLite(r),
        at: new Date(r.updated_at).toISOString(),
      }));
    },
    []
  );
}

export interface FriendsWatchingItem {
  title: TitleLite;
  friends: number;
}

export async function getFriendsWatching(
  viewerId: string,
  limit = 12
): Promise<FriendsWatchingItem[]> {
  return safe(
    "friendsWatching",
    async () => {
      const rows = await queryRows<TitleLiteRow & { friends: number }>(
        buildFriendsWatchingQuery(viewerId, {
          limit,
          isDevMode: isDevUnpublishedMode(),
        })
      );
      return rows.map((r) => ({
        title: mapTitleLite(r),
        friends: Number(r.friends),
      }));
    },
    []
  );
}

/** Verdict counts per tier, keyed 1..6. */
export async function getVerdictBreakdown(
  userId: string
): Promise<Record<number, number>> {
  return safe(
    "verdictBreakdown",
    async () => {
      const rows = await queryRows<{ verdict: number; n: number }>(
        buildVerdictBreakdownQuery(userId, isDevUnpublishedMode())
      );
      const out: Record<number, number> = {
        1: 0,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
        6: 0,
      };
      for (const r of rows) out[Number(r.verdict)] = Number(r.n);
      return out;
    },
    { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
  );
}

export interface OnboardingState {
  ratings: number;
  onboarded: boolean;
}

/** Ratings count and whether the welcome quiz was finished (fails soft as done). */
export async function getOnboardingState(
  userId: string
): Promise<OnboardingState> {
  return safe(
    "onboardingState",
    async () => {
      const [row] = await queryRows<{
        ratings: number;
        onboarded: boolean;
      }>(sql`
        SELECT
          (SELECT count(*)::int FROM ratings WHERE user_id = ${userId}::uuid) AS ratings,
          EXISTS (
            SELECT 1 FROM profile_extras
            WHERE user_id = ${userId}::uuid AND onboarded_at IS NOT NULL
          ) AS onboarded
      `);
      return {
        ratings: Number(row?.ratings ?? 0),
        onboarded: Boolean(row?.onboarded),
      };
    },
    { ratings: 0, onboarded: true }
  );
}
