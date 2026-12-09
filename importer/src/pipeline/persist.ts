import { createHash } from "crypto";
import { eq, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { schema } from "../db";
import type { NormalizedTitle } from "./normalize";
import type { ResolutionAction } from "./resolve";

export interface PersistOptions {
  sourceId: string;
  externalId: string;
  rawPayload: unknown;
  normalized: NormalizedTitle;
  resolution: ResolutionAction;
  pipelineRunId: string;
}

export interface PersistResult {
  success: boolean;
  titleId?: string;
  action: "created" | "updated" | "queued" | "skipped" | "failed";
  error?: string;
}

function computeHash(data: unknown): string {
  const json = typeof data === "string" ? data : JSON.stringify(data ?? "");
  return createHash("sha256").update(json).digest("hex");
}

/**
 * Generate a unique slug by checking existing slugs in the database
 */
async function generateUniqueSlug(
  tx: Parameters<
    Parameters<PostgresJsDatabase<typeof schema>["transaction"]>[0]
  >[0],
  baseSlug: string,
  existingTitleId?: string
): Promise<string> {
  let candidate = baseSlug;
  let counter = 1;

  while (true) {
    const found = await tx
      .select({ id: schema.titles.id })
      .from(schema.titles)
      .where(eq(schema.titles.slug, candidate))
      .limit(1);

    if (
      found.length === 0 ||
      (existingTitleId && found[0].id === existingTitleId)
    ) {
      return candidate;
    }

    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }
}

/**
 * Persist a single title atomically within its own transaction.
 * If an error occurs, the transaction rolls back and an error is recorded in `ingestion_errors`.
 */
export async function persistTitle(
  db: PostgresJsDatabase<typeof schema>,
  options: PersistOptions
): Promise<PersistResult> {
  const {
    sourceId,
    externalId,
    rawPayload,
    normalized,
    resolution,
    pipelineRunId,
  } = options;

  // Handle ambiguous candidate match -> insert to review_queue and do not persist to titles
  if (resolution.type === "AMBIGUOUS") {
    try {
      await db.insert(schema.reviewQueue).values({
        source: sourceId,
        externalId,
        reason: resolution.reason,
        payload: normalized,
      });

      return {
        success: true,
        action: "queued",
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      await recordIngestionError(db, {
        source: sourceId,
        externalId,
        mediaType: normalized.type,
        errorStage: "resolve_queue",
        errorMessage: errMsg,
        payload: rawPayload,
        pipelineRunId,
      });
      return { success: false, action: "failed", error: errMsg };
    }
  }

  // Retrieve source rights status
  const sourceRows = await db
    .select({ rightsStatus: schema.sources.rightsStatus })
    .from(schema.sources)
    .where(eq(schema.sources.id, sourceId))
    .limit(1);

  const rightsStatus = sourceRows[0]?.rightsStatus ?? "dev-only";
  const isPublishable =
    rightsStatus === "permitted" || rightsStatus === "licensed";

  try {
    const titleId = await db.transaction(async (tx) => {
      // 1. Store / Update raw_records
      const payloadHash = computeHash(rawPayload);
      await tx
        .insert(schema.rawRecords)
        .values({
          source: sourceId,
          externalId,
          mediaType: normalized.type,
          payload: rawPayload,
          hash: payloadHash,
        })
        .onConflictDoUpdate({
          target: [
            schema.rawRecords.source,
            schema.rawRecords.externalId,
            schema.rawRecords.mediaType,
          ],
          set: {
            payload: rawPayload,
            hash: payloadHash,
            fetchedAt: sql`now()`,
          },
        });

      let targetTitleId: string;

      if (
        resolution.type === "EXACT_UPDATE" ||
        resolution.type === "FUZZY_MATCH"
      ) {
        targetTitleId = resolution.titleId;

        // Check if title is admin-locked (skip overwriting if locked)
        const [existingTitle] = await tx
          .select({
            isAdminLocked: schema.titles.isAdminLocked,
            type: schema.titles.type,
            format: schema.titles.format,
          })
          .from(schema.titles)
          .where(eq(schema.titles.id, targetTitleId))
          .limit(1);

        if (!existingTitle?.isAdminLocked) {
          // If existing is manga and incoming is manhwa, upgrade type to 'manhwa' and country_of_origin to 'KR'
          const shouldUpgradeToManhwa =
            existingTitle?.type === "manga" && normalized.type === "manhwa";

          // Update title metadata (do not overwrite if new data is empty)
          await tx
            .update(schema.titles)
            .set({
              ...(shouldUpgradeToManhwa
                ? { type: "manhwa", countryOfOrigin: "KR" }
                : {}),
              format: normalized.format ?? existingTitle?.format ?? null,
              title: normalized.title,
              titleEnglish: normalized.titleEnglish,
              titleNative: normalized.titleNative,
              normalizedTitle: normalized.normalizedTitle,
              year: normalized.year,
              season: normalized.season,
              status: normalized.status,
              episodes: normalized.episodes,
              chapters: normalized.chapters,
              volumes: normalized.volumes,
              durationMinutes: normalized.durationMinutes,
              countryOfOrigin: shouldUpgradeToManhwa
                ? "KR"
                : normalized.countryOfOrigin,
              ageRating: normalized.ageRating,
              synopsis: normalized.synopsis,
              synopsisSource: sourceId,
              coverSourceUrl: normalized.coverSourceUrl,
              trailerYoutubeId: normalized.trailerYoutubeId,
              ...(normalized.trailerYoutubeId
                ? {
                    trailerFirstSeenAt: sql`COALESCE(${schema.titles.trailerFirstSeenAt}, now())`,
                  }
                : {}),
              sourcePopularityRank: normalized.sourcePopularityRank,
              isPublishable,
              updatedAt: sql`now()`,
            })
            .where(eq(schema.titles.id, targetTitleId));
        }
      } else {
        // CREATE_NEW
        const uniqueSlug = await generateUniqueSlug(tx, normalized.slug);

        const [inserted] = await tx
          .insert(schema.titles)
          .values({
            slug: uniqueSlug,
            type: normalized.type,
            format: normalized.format ?? null,
            title: normalized.title,
            titleEnglish: normalized.titleEnglish,
            titleNative: normalized.titleNative,
            normalizedTitle: normalized.normalizedTitle,
            year: normalized.year,
            season: normalized.season,
            status: normalized.status,
            episodes: normalized.episodes,
            chapters: normalized.chapters,
            volumes: normalized.volumes,
            durationMinutes: normalized.durationMinutes,
            countryOfOrigin: normalized.countryOfOrigin,
            ageRating: normalized.ageRating,
            synopsis: normalized.synopsis,
            synopsisSource: sourceId,
            coverSourceUrl: normalized.coverSourceUrl,
            trailerYoutubeId: normalized.trailerYoutubeId,
            trailerFirstSeenAt: normalized.trailerYoutubeId ? sql`now()` : null,
            sourcePopularityRank: normalized.sourcePopularityRank,
            primarySource: sourceId,
            isPublishable,
          })
          .returning({ id: schema.titles.id });

        targetTitleId = inserted.id;
      }

      // 2. Upsert external_ids mapping with domain
      const domain = normalized.type === "anime" ? "screen" : "print";
      await tx
        .insert(schema.externalIds)
        .values({
          titleId: targetTitleId,
          provider: sourceId,
          externalId,
          domain,
        })
        .onConflictDoUpdate({
          target: [
            schema.externalIds.provider,
            schema.externalIds.externalId,
            schema.externalIds.domain,
          ],
          set: { titleId: targetTitleId },
        });

      // 3. Alt names
      for (const alt of normalized.altNames) {
        await tx
          .insert(schema.titleAltNames)
          .values({
            titleId: targetTitleId,
            name: alt.name,
            normalizedName: alt.normalizedName,
            language: alt.language ?? null,
          })
          .onConflictDoNothing();
      }

      // 4. Genres & title_genres
      for (const g of normalized.genres) {
        const [genreRow] = await tx
          .insert(schema.genres)
          .values({
            slug: g.slug,
            name: g.name,
          })
          .onConflictDoUpdate({
            target: schema.genres.slug,
            set: { name: g.name },
          })
          .returning({ id: schema.genres.id });

        if (genreRow) {
          await tx
            .insert(schema.titleGenres)
            .values({
              titleId: targetTitleId,
              genreId: genreRow.id,
            })
            .onConflictDoNothing();
        }
      }

      // 5. Studios & title_studios
      for (const s of normalized.studios) {
        const [studioRow] = await tx
          .insert(schema.studios)
          .values({
            slug: s.slug,
            name: s.name,
          })
          .onConflictDoUpdate({
            target: schema.studios.slug,
            set: { name: s.name },
          })
          .returning({ id: schema.studios.id });

        if (studioRow) {
          await tx
            .insert(schema.titleStudios)
            .values({
              titleId: targetTitleId,
              studioId: studioRow.id,
            })
            .onConflictDoNothing();
        }
      }

      // 6. People & title_people
      for (const p of normalized.people) {
        const [personRow] = await tx
          .insert(schema.people)
          .values({
            slug: p.slug,
            name: p.name,
          })
          .onConflictDoUpdate({
            target: schema.people.slug,
            set: { name: p.name },
          })
          .returning({ id: schema.people.id });

        if (personRow) {
          await tx
            .insert(schema.titlePeople)
            .values({
              titleId: targetTitleId,
              personId: personRow.id,
              role: p.role,
            })
            .onConflictDoNothing();
        }
      }

      // 7. Record field provenance hashes
      const trackedFields: Array<[string, unknown]> = [
        ["title", normalized.title],
        ["title_english", normalized.titleEnglish],
        ["title_native", normalized.titleNative],
        ["year", normalized.year],
        ["status", normalized.status],
        ["synopsis", normalized.synopsis],
        ["episodes", normalized.episodes],
        ["chapters", normalized.chapters],
        ["volumes", normalized.volumes],
        ["cover_source_url", normalized.coverSourceUrl],
      ];

      for (const [fieldName, val] of trackedFields) {
        if (val !== null && val !== undefined) {
          await tx.insert(schema.provenance).values({
            titleId: targetTitleId,
            provider: sourceId,
            externalId,
            fieldName,
            sourceValueHash: computeHash(val),
            pipelineRunId,
          });
        }
      }

      // 8. Streaming links (anime)
      if (normalized.streamingLinks && normalized.streamingLinks.length > 0) {
        for (const s of normalized.streamingLinks) {
          await tx
            .insert(schema.titleStreamingLinks)
            .values({
              titleId: targetTitleId,
              platformName: s.platformName,
              url: s.url,
              sourceId,
            })
            .onConflictDoNothing();
        }
      }

      return targetTitleId;
    });

    // 9. Weekly airing slot. Outside the transaction and best effort, so an
    // import still succeeds before migration 0035 creates title_broadcasts.
    if (normalized.broadcast) {
      try {
        await db
          .insert(schema.titleBroadcasts)
          .values({
            titleId,
            dayOfWeek: normalized.broadcast.dayOfWeek,
            timeLocal: normalized.broadcast.timeLocal,
            timezone: normalized.broadcast.timezone,
          })
          .onConflictDoUpdate({
            target: schema.titleBroadcasts.titleId,
            set: {
              dayOfWeek: normalized.broadcast.dayOfWeek,
              timeLocal: normalized.broadcast.timeLocal,
              timezone: normalized.broadcast.timezone,
              updatedAt: new Date(),
            },
          });
      } catch (err) {
        console.warn(
          `[persist] broadcast slot skipped for ${normalized.slug}:`,
          err instanceof Error ? err.message : err
        );
      }
    }

    return {
      success: true,
      titleId,
      action: resolution.type === "CREATE_NEW" ? "created" : "updated",
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    await recordIngestionError(db, {
      source: sourceId,
      externalId,
      mediaType: normalized.type,
      errorStage: "persist",
      errorMessage: errMsg,
      payload: rawPayload,
      pipelineRunId,
    });

    return {
      success: false,
      action: "failed",
      error: errMsg,
    };
  }
}

export async function recordIngestionError(
  db: PostgresJsDatabase<typeof schema>,
  data: {
    source: string;
    externalId?: string;
    mediaType?: string;
    errorStage: string;
    errorMessage: string;
    payload?: unknown;
    pipelineRunId?: string;
  }
) {
  try {
    await db.insert(schema.ingestionErrors).values({
      source: data.source,
      externalId: data.externalId ?? null,
      mediaType: data.mediaType ?? null,
      errorStage: data.errorStage,
      errorMessage: data.errorMessage,
      payload: data.payload ?? null,
      pipelineRunId: data.pipelineRunId ?? null,
    });
  } catch (e) {
    console.error("Failed to record ingestion error to database:", e);
  }
}
