import { displayTitleSql } from "@/features/catalog/display-title";
import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, gte, sql, notInArray } from "drizzle-orm";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import { buildTasteEligibilityCondition } from "@/features/taste/eligibility";
import { buildTasteReadQuery } from "@/features/taste/queries";
import { matchPercent } from "@/features/taste/scoring";
import { logger } from "@/lib/logger";

export interface CandidatePick {
  id: string;
  slug?: string;
  title: string;
  type: string;
  source: "favorite" | "goat" | "peak" | "solid" | "recommended";
  verdict?: number | null;
}

export interface GetTasteCardDataOptions {
  includeBestMatch?: boolean; // default true
  publicCandidatesOnly?: boolean; // default false
}

import { EXCLUDED_GENRE_SLUGS } from "./genre-identity";
import type { BadgeIconName } from "@/features/badges/definitions";
export { EXCLUDED_GENRE_SLUGS };

export interface TasteCardGenreStat {
  name: string;
  slug: string;
  count: number; // total rated titles in this genre
  highCount: number; // rated Solid (4), Peak (5), or GOAT (6)
  verdictSum?: number; // sum of verdicts (1..6) for this genre
}

export interface TasteCardBadge {
  key: string;
  name: string;
  icon: BadgeIconName;
}

export interface TasteCardData {
  profile: {
    displayName: string;
    username: string;
    avatarColor: string;
    createdAt: string; // ISO string
    memberSinceFormatted: string; // e.g. "Nov 2026"
  };
  verdictCounts: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
    6: number;
  };
  verdictPercentages: {
    skip: number;
    pass: number;
    decent: number;
    solid: number;
    peak: number;
    goat: number;
  };
  totalRatings: number;
  totalReviews: number;
  genreStats: {
    topGenres: TasteCardGenreStat[];
    distinctGenreCount: number;
    topGenreShare: number;
    allGenres?: TasteCardGenreStat[];
  };
  candidates: CandidatePick[];
  bestMatchPercent: number | null;
  featuredBadges?: TasteCardBadge[];
}

/**
 * Loads all data needed to render and configure a user's Taste Card.
 * - Single serializable object.
 * - Strictly includes only the viewer's own data.
 * - bestMatchPercent is read-only (zero recomputations, zero writes, zero notifications).
 * - Excludes non-publishable titles following the canonical catalog predicate.
 */
export async function getTasteCardData(
  userId: string,
  options: GetTasteCardDataOptions = {}
): Promise<TasteCardData | null> {
  const { includeBestMatch = true, publicCandidatesOnly = false } = options;
  try {
    // 1. Fetch user profile
    const [profile] = await db
      .select({
        id: schema.profiles.id,
        username: schema.profiles.username,
        displayName: schema.profiles.displayName,
        avatarColor: schema.profiles.avatarColor,
        createdAt: schema.profiles.createdAt,
        tasteCircleOptOut: schema.profiles.tasteCircleOptOut,
        tasteRatingsChangedAt: schema.profiles.tasteRatingsChangedAt,
        tasteComputedAt: schema.profiles.tasteComputedAt,
      })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, userId))
      .limit(1);

    if (!profile) {
      return null;
    }

    const showDevUnpublished = isDevUnpublishedMode();
    const publishCheck = showDevUnpublished
      ? sql`true`
      : eq(schema.titles.isPublishable, true);

    // 2. Ratings & Verdict distribution (publishable titles only)
    const ratingRows = await db
      .select({
        verdict: schema.ratings.verdict,
        count: sql<number>`cast(count(*) as int)`,
      })
      .from(schema.ratings)
      .innerJoin(schema.titles, eq(schema.ratings.titleId, schema.titles.id))
      .where(and(eq(schema.ratings.userId, userId), publishCheck))
      .groupBy(schema.ratings.verdict);

    const verdictCounts: Record<1 | 2 | 3 | 4 | 5 | 6, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
    };
    let totalRatings = 0;

    for (const r of ratingRows) {
      const v = Number(r.verdict) as 1 | 2 | 3 | 4 | 5 | 6;
      if (v in verdictCounts) {
        const cnt = Number(r.count) || 0;
        verdictCounts[v] = cnt;
        totalRatings += cnt;
      }
    }

    const pct = (count: number) =>
      totalRatings > 0 ? Math.round((count / totalRatings) * 100) : 0;

    const verdictPercentages = {
      skip: pct(verdictCounts[1]),
      pass: pct(verdictCounts[2]),
      decent: pct(verdictCounts[3]),
      solid: pct(verdictCounts[4]),
      peak: pct(verdictCounts[5]),
      goat: pct(verdictCounts[6]),
    };

    // 3. Review count (matching profile page logic)
    const [reviewCountRow] = await db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(schema.reviews)
      .innerJoin(schema.titles, eq(schema.reviews.titleId, schema.titles.id))
      .where(and(eq(schema.reviews.userId, userId), publishCheck));

    const totalReviews = Number(reviewCountRow?.count) || 0;

    // 4. Genre stats query (one query over user's ratings joined to title_genres and genres)
    const genreRows = await db
      .select({
        name: schema.genres.name,
        slug: schema.genres.slug,
        verdict: schema.ratings.verdict,
      })
      .from(schema.ratings)
      .innerJoin(schema.titles, eq(schema.ratings.titleId, schema.titles.id))
      .innerJoin(
        schema.titleGenres,
        eq(schema.titles.id, schema.titleGenres.titleId)
      )
      .innerJoin(
        schema.genres,
        eq(schema.titleGenres.genreId, schema.genres.id)
      )
      .where(
        and(
          eq(schema.ratings.userId, userId),
          publishCheck,
          notInArray(schema.genres.slug, [...EXCLUDED_GENRE_SLUGS])
        )
      );

    const genreMap = new Map<
      string,
      {
        name: string;
        slug: string;
        total: number;
        high: number;
        verdictSum: number;
      }
    >();

    for (const r of genreRows) {
      const key = r.slug.toLowerCase().trim();
      if ((EXCLUDED_GENRE_SLUGS as readonly string[]).includes(key)) {
        continue;
      }
      let item = genreMap.get(key);
      if (!item) {
        item = {
          name: r.name,
          slug: r.slug,
          total: 0,
          high: 0,
          verdictSum: 0,
        };
        genreMap.set(key, item);
      }
      item.total += 1;
      item.verdictSum += r.verdict;
      if (r.verdict >= 4) {
        item.high += 1;
      }
    }

    const allGenreStats: TasteCardGenreStat[] = Array.from(
      genreMap.values()
    ).map((g) => ({
      name: g.name,
      slug: g.slug,
      count: g.total,
      highCount: g.high,
      verdictSum: g.verdictSum,
    }));

    // Rank genres by highCount DESC, ties by total count DESC, then name ASC
    allGenreStats.sort((a, b) => {
      if (b.highCount !== a.highCount) {
        return b.highCount - a.highCount;
      }
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.name.localeCompare(b.name);
    });

    const topGenres = allGenreStats.slice(0, 3);
    const distinctGenreCount = allGenreStats.length;
    const topGenreShare =
      totalRatings > 0 && topGenres[0] ? topGenres[0].count / totalRatings : 0;

    // 5. Candidate Top Picks: up to 12 titles
    // For public card: NEVER read title_favorites; Peak and GOAT titles first, then Solid.
    // For own-user card: title_favorites first (with user's verdict if rated), then Peak and GOAT titles, then Solid.
    const favPromise = publicCandidatesOnly
      ? Promise.resolve([])
      : db
          .select({
            id: schema.titles.id,
            slug: schema.titles.slug,
            title: displayTitleSql(),
            titleEnglish: schema.titles.titleEnglish,
            type: schema.titles.type,
            createdAt: schema.titleFavorites.createdAt,
            verdict: schema.ratings.verdict,
          })
          .from(schema.titleFavorites)
          .innerJoin(
            schema.titles,
            eq(schema.titleFavorites.titleId, schema.titles.id)
          )
          .leftJoin(
            schema.ratings,
            and(
              eq(schema.ratings.titleId, schema.titleFavorites.titleId),
              eq(schema.ratings.userId, userId)
            )
          )
          .where(and(eq(schema.titleFavorites.userId, userId), publishCheck))
          .orderBy(desc(schema.titleFavorites.createdAt))
          .limit(12);

    const [favRows, mpRows, recRows] = await Promise.all([
      favPromise,
      db
        .select({
          id: schema.titles.id,
          slug: schema.titles.slug,
          title: displayTitleSql(),
          titleEnglish: schema.titles.titleEnglish,
          type: schema.titles.type,
          updatedAt: schema.ratings.updatedAt,
        })
        .from(schema.ratings)
        .innerJoin(schema.titles, eq(schema.ratings.titleId, schema.titles.id))
        .where(
          and(
            eq(schema.ratings.userId, userId),
            gte(schema.ratings.verdict, 5),
            publishCheck
          )
        )
        .orderBy(desc(schema.ratings.verdict), desc(schema.ratings.updatedAt))
        .limit(12),
      db
        .select({
          id: schema.titles.id,
          slug: schema.titles.slug,
          title: displayTitleSql(),
          titleEnglish: schema.titles.titleEnglish,
          type: schema.titles.type,
          updatedAt: schema.ratings.updatedAt,
        })
        .from(schema.ratings)
        .innerJoin(schema.titles, eq(schema.ratings.titleId, schema.titles.id))
        .where(
          and(
            eq(schema.ratings.userId, userId),
            eq(schema.ratings.verdict, 4),
            publishCheck
          )
        )
        .orderBy(desc(schema.ratings.updatedAt))
        .limit(12),
    ]);

    const candidates: CandidatePick[] = [];
    const seenTitleIds = new Set<string>();

    for (const f of favRows) {
      if (candidates.length >= 12) break;
      if (!seenTitleIds.has(f.id)) {
        seenTitleIds.add(f.id);
        candidates.push({
          id: f.id,
          slug: f.slug,
          title: f.titleEnglish || f.title,
          type: f.type,
          source: "favorite",
          verdict: f.verdict ?? null,
        });
      }
    }

    for (const m of mpRows) {
      if (candidates.length >= 12) break;
      if (!seenTitleIds.has(m.id)) {
        seenTitleIds.add(m.id);
        candidates.push({
          id: m.id,
          slug: m.slug,
          title: m.titleEnglish || m.title,
          type: m.type,
          source: "peak",
          verdict: 5,
        });
      }
    }

    for (const r of recRows) {
      if (candidates.length >= 12) break;
      if (!seenTitleIds.has(r.id)) {
        seenTitleIds.add(r.id);
        candidates.push({
          id: r.id,
          slug: r.slug,
          title: r.titleEnglish || r.title,
          type: r.type,
          source: "solid",
          verdict: 4,
        });
      }
    }

    // 6. Best Match Percent: Strictly READ-ONLY path
    // Zero recomputations, zero notifications, zero writes to taste_pair_cache
    let bestMatchPercent: number | null = null;

    if (includeBestMatch) {
      try {
        const configRes = await getCachedTasteCircleConfigSetting();
        const config = configRes.value;

        if (config.enabled && !profile.tasteCircleOptOut) {
          // Cache must be fresh; if missing or stale, return null
          const isFresh =
            Boolean(profile.tasteComputedAt) &&
            (!profile.tasteRatingsChangedAt ||
              profile.tasteComputedAt! >= profile.tasteRatingsChangedAt) &&
            Date.now() - profile.tasteComputedAt!.getTime() <=
              config.cacheMinutes * 60 * 1000;

          if (isFresh) {
            const eligibilityCondition = buildTasteEligibilityCondition({
              viewerId: userId,
            });
            const readQuery = buildTasteReadQuery(userId, eligibilityCondition);

            const rawRows = await db.execute<{
              shared_count: number;
              points: number;
            }>(readQuery);

            const rows = Array.isArray(rawRows)
              ? rawRows
              : ((rawRows as { rows?: typeof rawRows }).rows ?? []);

            let highestPct: number | null = null;

            for (const row of rows) {
              const shared = Number(row.shared_count) || 0;
              const pts = Number(row.points) || 0;

              if (shared >= config.minShared) {
                const pct = matchPercent(pts, shared, config.minShared);
                if (pct !== null && pct >= config.minMatchPercent) {
                  if (highestPct === null || pct > highestPct) {
                    highestPct = pct;
                  }
                }
              }
            }

            bestMatchPercent = highestPct;
          }
        }
      } catch (tasteErr) {
        logger.warn("getTasteCardData: read-only match query failed", tasteErr);
        bestMatchPercent = null;
      }
    }

    const createdDate = new Date(profile.createdAt);
    const memberSinceFormatted = createdDate.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });

    return {
      profile: {
        displayName: profile.displayName || profile.username,
        username: profile.username,
        avatarColor: profile.avatarColor || "text-primary",
        createdAt: profile.createdAt.toISOString(),
        memberSinceFormatted,
      },
      verdictCounts,
      verdictPercentages,
      totalRatings,
      totalReviews,
      genreStats: {
        topGenres,
        distinctGenreCount,
        topGenreShare,
        allGenres: allGenreStats,
      },
      candidates,
      bestMatchPercent,
    };
  } catch (err) {
    logger.error("getTasteCardData unexpected error", err);
    return null;
  }
}
