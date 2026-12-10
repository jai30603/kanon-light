import "server-only";
import { formatLibraryProgress } from "@/features/library/progress";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, or, desc, inArray, sql } from "drizzle-orm";
import type { UserProfile, LibraryEntry, Review, MediaType } from "@/lib/types";
import { calculateVerdictScore, type VerdictLevel } from "@/lib/verdict-config";
import {
  mapRowToTitle,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";
import { formatUserInitials } from "@/features/reviews/queries";
import { queryRows } from "@/features/platform/run";
import {
  mapTitleLite,
  type TitleLite,
  type TitleLiteRow,
} from "@/features/platform/title-lite";
import { buildProfileVerdictsQuery } from "./verdicts-sql";

export interface UserProfileResult {
  profile: UserProfile | null;
  isOwner: boolean;
  isPrivateRestricted: boolean;
  isBlockedRestricted?: boolean;
  isBlockedByMe?: boolean;
  isBlockedByThem?: boolean;
}

export interface GetUserProfileOptions {
  viewerIsAdmin?: boolean;
}

export async function getUserProfileData(
  username: string,
  viewerUserId?: string,
  options: GetUserProfileOptions = {}
): Promise<UserProfileResult> {
  const { viewerIsAdmin = false } = options;
  const cleanUsername = username.toLowerCase().trim();

  // 1. Fetch user profile
  const [dbProfile] = await db
    .select()
    .from(schema.profiles)
    .where(eq(sql`lower(${schema.profiles.username})`, cleanUsername))
    .limit(1);

  if (!dbProfile) {
    return {
      profile: null,
      isOwner: false,
      isPrivateRestricted: false,
      isBlockedRestricted: false,
      isBlockedByMe: false,
      isBlockedByThem: false,
    };
  }

  const isOwner = Boolean(viewerUserId && viewerUserId === dbProfile.id);

  // 1.5. Symmetric Block Check
  // If either user has blocked the other, hide profile data both ways (bypassed for admins)
  if (viewerUserId && !isOwner && !viewerIsAdmin) {
    const blockRows = await db
      .select({
        blockerId: schema.blocks.blockerId,
        blockedId: schema.blocks.blockedId,
      })
      .from(schema.blocks)
      .where(
        or(
          and(
            eq(schema.blocks.blockerId, viewerUserId),
            eq(schema.blocks.blockedId, dbProfile.id)
          ),
          and(
            eq(schema.blocks.blockerId, dbProfile.id),
            eq(schema.blocks.blockedId, viewerUserId)
          )
        )
      );

    if (blockRows.length > 0) {
      const isBlockedByMe = blockRows.some((b) => b.blockerId === viewerUserId);
      const isBlockedByThem = blockRows.some(
        (b) => b.blockerId === dbProfile.id
      );

      return {
        profile: {
          id: dbProfile.id,
          username: dbProfile.username,
          displayName: dbProfile.displayName || dbProfile.username,
          initials: formatUserInitials(
            dbProfile.displayName,
            dbProfile.username
          ),
          color: dbProfile.avatarColor,
          bio: "",
          joinedDate: `Joined ${new Date(dbProfile.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })}`,
          isPrivate: dbProfile.isPrivate,
          role: dbProfile.role || "user",
          isSuspended: dbProfile.isSuspended ?? false,
          searchIndexingOptOut: dbProfile.searchIndexingOptOut ?? false,
          stats: {
            animeWatched: 0,
            mangaRead: 0,
            manhwaRead: 0,
            novelCompleted: 0,
            totalReviews: 0,
            meanScore: 0,
          },
          verdictCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
          favorites: [],
          libraryItems: [],
          recentReviews: [],
        },
        isOwner: false,
        isPrivateRestricted: false,
        isBlockedRestricted: true,
        isBlockedByMe,
        isBlockedByThem,
      };
    }
  }

  let isAcceptedFollower = false;
  if (viewerUserId && !isOwner) {
    const followRecord = await db
      .select({ status: schema.follows.status })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, viewerUserId),
          eq(schema.follows.followingId, dbProfile.id),
          eq(schema.follows.status, "accepted")
        )
      )
      .limit(1);
    isAcceptedFollower = followRecord.length > 0;
  }

  if (
    dbProfile.isPrivate &&
    !isOwner &&
    !isAcceptedFollower &&
    !viewerIsAdmin
  ) {
    return {
      profile: {
        id: dbProfile.id,
        username: dbProfile.username,
        displayName: dbProfile.displayName || dbProfile.username,
        initials: formatUserInitials(dbProfile.displayName, dbProfile.username),
        color: dbProfile.avatarColor,
        bio: dbProfile.bio || "",
        joinedDate: `Joined ${new Date(dbProfile.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })}`,
        isPrivate: true,
        role: dbProfile.role || "user",
        isSuspended: dbProfile.isSuspended ?? false,
        searchIndexingOptOut: dbProfile.searchIndexingOptOut ?? false,
        stats: {
          animeWatched: 0,
          mangaRead: 0,
          manhwaRead: 0,
          novelCompleted: 0,
          totalReviews: 0,
          meanScore: 0,
        },
        verdictCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        favorites: [],
        libraryItems: [],
        recentReviews: [],
      },
      isOwner: false,
      isPrivateRestricted: true,
      isBlockedRestricted: false,
      isBlockedByMe: false,
      isBlockedByThem: false,
    };
  }

  // 2. Fetch rating statistics and verdict distribution
  const ratingsRows = await db
    .select({
      verdict: schema.ratings.verdict,
      count: sql<number>`cast(count(*) as int)`,
    })
    .from(schema.ratings)
    .where(eq(schema.ratings.userId, dbProfile.id))
    .groupBy(schema.ratings.verdict);

  const verdictCounts: Record<VerdictLevel, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
  };

  for (const r of ratingsRows) {
    const v = r.verdict as VerdictLevel;
    if (v in verdictCounts) {
      verdictCounts[v] = Number(r.count);
    }
  }

  const totalRatingCount = Object.values(verdictCounts).reduce(
    (sum, c) => sum + c,
    0
  );
  const meanScore = Number(calculateVerdictScore(verdictCounts).toFixed(1));

  const showDevUnpublished = isDevUnpublishedMode();
  const publishCheckSql = showDevUnpublished
    ? sql`true`
    : eq(schema.titles.isPublishable, true);

  // 3. Fetch user library entries with titles & user verdicts
  const libraryRows = await db
    .select({
      entry: schema.libraryEntries,
      title: schema.titles,
      rating: schema.ratings.verdict,
    })
    .from(schema.libraryEntries)
    .innerJoin(
      schema.titles,
      eq(schema.libraryEntries.titleId, schema.titles.id)
    )
    .leftJoin(
      schema.ratings,
      and(
        eq(schema.ratings.titleId, schema.libraryEntries.titleId),
        eq(schema.ratings.userId, schema.libraryEntries.userId)
      )
    )
    .where(and(eq(schema.libraryEntries.userId, dbProfile.id), publishCheckSql))
    .orderBy(desc(schema.libraryEntries.updatedAt));

  let animeWatched = 0;
  let mangaRead = 0;
  let manhwaRead = 0;
  let novelCompleted = 0;

  for (const r of libraryRows) {
    if (r.entry.status === "completed") {
      if (r.title.type === "anime") animeWatched++;
      else if (r.title.type === "manga") mangaRead++;
      else if (r.title.type === "manhwa") manhwaRead++;
      else if (r.title.type === "novel") novelCompleted++;
    }
  }

  const libraryTitleIds = libraryRows.map((r) => r.title.id);
  let libraryItems: LibraryEntry[] = [];

  if (libraryTitleIds.length > 0) {
    const [genreRows, studioRows, peopleRows] = await Promise.all([
      db
        .select({
          titleId: schema.titleGenres.titleId,
          genreName: schema.genres.name,
        })
        .from(schema.titleGenres)
        .innerJoin(
          schema.genres,
          eq(schema.titleGenres.genreId, schema.genres.id)
        )
        .where(inArray(schema.titleGenres.titleId, libraryTitleIds)),

      db
        .select({
          titleId: schema.titleStudios.titleId,
          studioName: schema.studios.name,
        })
        .from(schema.titleStudios)
        .innerJoin(
          schema.studios,
          eq(schema.titleStudios.studioId, schema.studios.id)
        )
        .where(inArray(schema.titleStudios.titleId, libraryTitleIds)),

      db
        .select({
          titleId: schema.titlePeople.titleId,
          personName: schema.people.name,
        })
        .from(schema.titlePeople)
        .innerJoin(
          schema.people,
          eq(schema.titlePeople.personId, schema.people.id)
        )
        .where(inArray(schema.titlePeople.titleId, libraryTitleIds)),
    ]);

    const genresByTitle = new Map<string, string[]>();
    for (const g of genreRows) {
      const list = genresByTitle.get(g.titleId) || [];
      list.push(g.genreName);
      genresByTitle.set(g.titleId, list);
    }

    const studiosByTitle = new Map<string, string[]>();
    for (const s of studioRows) {
      const list = studiosByTitle.get(s.titleId) || [];
      list.push(s.studioName);
      studiosByTitle.set(s.titleId, list);
    }

    const authorsByTitle = new Map<string, string[]>();
    for (const p of peopleRows) {
      const list = authorsByTitle.get(p.titleId) || [];
      list.push(p.personName);
      authorsByTitle.set(p.titleId, list);
    }

    libraryItems = libraryRows.map((r) => {
      const mappedTitle = mapRowToTitle(r.title, {
        genres: genresByTitle.get(r.title.id) || [],
        studios: studiosByTitle.get(r.title.id) || [],
        authors: authorsByTitle.get(r.title.id) || [],
      });

      const progressStr = formatLibraryProgress({
        status: r.entry.status,
        progress: r.entry.progress,
        type: r.title.type,
        episodes: r.title.episodes,
        chapters: r.title.chapters,
      });

      return {
        title: mappedTitle,
        status: r.entry.status as LibraryEntry["status"],
        userVerdict: r.rating ? (r.rating as VerdictLevel) : undefined,
        progress: progressStr,
        updatedAt: r.entry.updatedAt.toISOString(),
      };
    });
  }

  // 4. Fetch user reviews with titles
  const reviewRows = await db
    .select({
      review: schema.reviews,
      title: schema.titles,
    })
    .from(schema.reviews)
    .innerJoin(schema.titles, eq(schema.reviews.titleId, schema.titles.id))
    .where(and(eq(schema.reviews.userId, dbProfile.id), publishCheckSql))
    .orderBy(desc(schema.reviews.createdAt));

  const recentReviews: Review[] = reviewRows.map((r) => ({
    id: r.review.id,
    titleSlug: r.title.slug,
    titleName: r.title.titleEnglish || r.title.title,
    titleType: r.title.type as MediaType,
    username: dbProfile.username,
    displayName: dbProfile.displayName || dbProfile.username,
    userInitials: formatUserInitials(dbProfile.displayName, dbProfile.username),
    userColor: dbProfile.avatarColor || "text-primary",
    verdict: r.review.verdict as VerdictLevel,
    content: r.review.body,
    isSpoiler: r.review.containsSpoilers,
    createdAt: new Date(r.review.createdAt).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    likes: r.review.likeCount,
    replies: 0,
  }));

  const userProfile: UserProfile = {
    id: dbProfile.id,
    username: dbProfile.username,
    displayName: dbProfile.displayName || dbProfile.username,
    initials: formatUserInitials(dbProfile.displayName, dbProfile.username),
    color: dbProfile.avatarColor,
    bio: dbProfile.bio || "No bio provided yet.",
    joinedDate: `Joined ${new Date(dbProfile.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })}`,
    isPrivate: dbProfile.isPrivate,
    role: dbProfile.role || "user",
    isSuspended: dbProfile.isSuspended ?? false,
    searchIndexingOptOut: dbProfile.searchIndexingOptOut ?? false,
    stats: {
      animeWatched,
      mangaRead,
      manhwaRead,
      novelCompleted,
      totalReviews: totalRatingCount || recentReviews.length,
      meanScore,
    },
    verdictCounts,
    favorites: [],
    libraryItems,
    recentReviews,
  };

  return {
    profile: userProfile,
    isOwner,
    isPrivateRestricted: false,
    isBlockedRestricted: false,
    isBlockedByMe: false,
    isBlockedByThem: false,
  };
}

export interface ProfileVerdictItem {
  title: TitleLite;
  verdict: VerdictLevel;
  ratedAt: string;
  hasReview: boolean;
}

/** Profile Verdicts tab: rated publishable titles, newest first. Empty on error. */
export async function getProfileVerdicts(
  userId: string
): Promise<ProfileVerdictItem[]> {
  try {
    const rows = await queryRows<
      TitleLiteRow & {
        verdict: number;
        rated_at: string | Date;
        has_review: boolean;
      }
    >(buildProfileVerdictsQuery({ userId, isDevMode: isDevUnpublishedMode() }));
    return rows.map((r) => ({
      title: mapTitleLite(r),
      verdict: Number(r.verdict) as VerdictLevel,
      ratedAt: new Date(r.rated_at).toISOString(),
      hasReview: Boolean(r.has_review),
    }));
  } catch {
    return [];
  }
}

export interface HomeUserCounts {
  ratings: number;
  reviews: number;
  collections: number;
}

/** Real counts for the home welcome card. Zeros on error. */
export async function getHomeUserCounts(
  userId: string
): Promise<HomeUserCounts> {
  try {
    const rows = await queryRows<{
      ratings: number;
      reviews: number;
      collections: number;
    }>(sql`
      SELECT
        (SELECT count(*)::int FROM ratings WHERE user_id = ${userId}::uuid) AS ratings,
        (SELECT count(*)::int FROM reviews WHERE user_id = ${userId}::uuid) AS reviews,
        (SELECT count(*)::int FROM collections WHERE user_id = ${userId}::uuid) AS collections
    `);
    const r = rows[0];
    return {
      ratings: Number(r?.ratings ?? 0),
      reviews: Number(r?.reviews ?? 0),
      collections: Number(r?.collections ?? 0),
    };
  } catch {
    return { ratings: 0, reviews: 0, collections: 0 };
  }
}
