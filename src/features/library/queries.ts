import "server-only";
import { formatLibraryProgress } from "@/features/library/progress";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, inArray, or } from "drizzle-orm";
import type { LibraryEntry, LibraryStatus, Title } from "@/lib/types";
import {
  mapRowToTitle,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";

export interface UserLibraryItem extends LibraryEntry {
  rawEntry: typeof schema.libraryEntries.$inferSelect;
}

export async function getUserTitleLibraryStatus(
  titleId: string,
  userId?: string
): Promise<{ status: LibraryStatus; progress?: number | null } | null> {
  if (!userId) return null;

  const [row] = await db
    .select({
      status: schema.libraryEntries.status,
      progress: schema.libraryEntries.progress,
    })
    .from(schema.libraryEntries)
    .where(
      and(
        eq(schema.libraryEntries.titleId, titleId),
        eq(schema.libraryEntries.userId, userId)
      )
    )
    .limit(1);

  if (!row) return null;

  return {
    status: row.status as LibraryStatus,
    progress: row.progress,
  };
}

export async function getUserLibrary(
  username: string,
  viewerUserId?: string,
  filterStatus?: LibraryStatus,
  options: { viewerIsAdmin?: boolean } = {}
): Promise<{
  entries: UserLibraryItem[];
  isPrivate: boolean;
  totalCount: number;
}> {
  // 1. Fetch profile to check suspension, blocks, and privacy
  const [profile] = await db
    .select()
    .from(schema.profiles)
    .where(eq(schema.profiles.username, username.toLowerCase()))
    .limit(1);

  if (!profile) {
    return { entries: [], isPrivate: false, totalCount: 0 };
  }

  const isOwner = Boolean(viewerUserId && viewerUserId === profile.id);

  // Suspension filter: suspended user's library is hidden from everyone except admin or self
  if (profile.isSuspended && !isOwner && !options.viewerIsAdmin) {
    return { entries: [], isPrivate: false, totalCount: 0 };
  }

  // Two-way block check: if blocked in either direction, library is hidden
  if (viewerUserId && !isOwner) {
    const [block] = await db
      .select({ id: schema.blocks.id })
      .from(schema.blocks)
      .where(
        or(
          and(
            eq(schema.blocks.blockerId, viewerUserId),
            eq(schema.blocks.blockedId, profile.id)
          ),
          and(
            eq(schema.blocks.blockerId, profile.id),
            eq(schema.blocks.blockedId, viewerUserId)
          )
        )
      )
      .limit(1);
    if (block) {
      return { entries: [], isPrivate: false, totalCount: 0 };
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
          eq(schema.follows.followingId, profile.id),
          eq(schema.follows.status, "accepted")
        )
      )
      .limit(1);
    isAcceptedFollower = followRecord.length > 0;
  }

  if (
    profile.isPrivate &&
    !isOwner &&
    !isAcceptedFollower &&
    !options.viewerIsAdmin
  ) {
    return { entries: [], isPrivate: true, totalCount: 0 };
  }

  // 2. Query library entries
  const conditions = [eq(schema.libraryEntries.userId, profile.id)];
  if (filterStatus) {
    conditions.push(eq(schema.libraryEntries.status, filterStatus));
  }

  const showDevUnpublished = isDevUnpublishedMode();
  if (!showDevUnpublished) {
    conditions.push(eq(schema.titles.isPublishable, true));
  }

  const rows = await db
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
    .where(and(...conditions))
    .orderBy(desc(schema.libraryEntries.updatedAt));

  if (rows.length === 0) {
    return { entries: [], isPrivate: profile.isPrivate, totalCount: 0 };
  }

  // 3. Fetch title genres & credits in batch
  const titleIds = rows.map((r) => r.title.id);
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
      .where(inArray(schema.titleGenres.titleId, titleIds)),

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
      .where(inArray(schema.titleStudios.titleId, titleIds)),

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
      .where(inArray(schema.titlePeople.titleId, titleIds)),
  ]);

  const genresByTitle = new Map<string, string[]>();
  for (const g of genreRows) {
    const list = genresByTitle.get(g.titleId) || [];
    list.push(g.genreName);
    genresByTitle.set(g.titleId, list);
  }

  const creditsByTitle = new Map<string, string[]>();
  for (const s of studioRows) {
    const list = creditsByTitle.get(s.titleId) || [];
    list.push(s.studioName);
    creditsByTitle.set(s.titleId, list);
  }
  for (const p of peopleRows) {
    const list = creditsByTitle.get(p.titleId) || [];
    list.push(p.personName);
    creditsByTitle.set(p.titleId, list);
  }

  const entries: UserLibraryItem[] = rows.map((r) => {
    const mappedTitle: Title = mapRowToTitle(r.title, {
      genres: genresByTitle.get(r.title.id) || [],
      studios: studioRows
        .filter((s) => s.titleId === r.title.id)
        .map((s) => s.studioName),
      authors: peopleRows
        .filter((p) => p.titleId === r.title.id)
        .map((p) => p.personName),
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
      status: r.entry.status as LibraryStatus,
      userVerdict: r.rating ? (r.rating as 1 | 2 | 3 | 4) : undefined,
      progress: progressStr,
      updatedAt: r.entry.updatedAt.toISOString(),
      rawEntry: r.entry,
    };
  });

  return {
    entries,
    isPrivate: profile.isPrivate,
    totalCount: entries.length,
  };
}

/** Title ids the user has written a review for. Empty on error. */
export async function getReviewedTitleIds(userId: string): Promise<string[]> {
  try {
    const rows = await db
      .select({ titleId: schema.reviews.titleId })
      .from(schema.reviews)
      .where(eq(schema.reviews.userId, userId));
    return rows.map((r) => r.titleId);
  } catch {
    return [];
  }
}
