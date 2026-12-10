import type { ImportOrder } from "../adapters/tenrai";
import { eq, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { schema } from "../db";
import {
  createSourceAdapter,
  getImportSource,
  type ImportSourceType,
} from "../adapters";
import type { JikanAnimeItem, JikanMangaItem } from "../adapters/jikan";
import {
  normalizeAnime,
  normalizeManga,
  normalizeNovel,
  type NormalizedTitle,
} from "./normalize";
import { resolveTitle } from "./resolve";
import { persistTitle, recordIngestionError } from "./persist";
import {
  getCheckpoint,
  saveCheckpoint,
  type CheckpointData,
} from "./checkpoint";
import { operationSuffix } from "./operation";

export type ImportType = "anime" | "manga" | "manhwa" | "novel";

export interface RunnerOptions {
  type: ImportType;
  source?: ImportSourceType;
  limit?: number; // total items to import (e.g. 10 or 300)
  resume?: boolean;
  dryRun?: boolean;
  novelSubtype?: "lightnovel" | "novel" | "both";
  /** "newest" walks titles newest first (Tenrai only); checkpoints are kept apart. */
  order?: ImportOrder;
  /**
   * A short newest-first pass that picks up new announcements and status
   * changes. Uses its own checkpoint name and never resumes.
   */
  refresh?: boolean;
}

export interface RunnerStats {
  runId: string;
  type: ImportType;
  totalFetched: number;
  totalCreated: number;
  totalUpdated: number;
  totalQueued: number;
  totalSkipped: number;
  totalFailed: number;
  durationMs: number;
}

export async function runPipeline(
  db: PostgresJsDatabase<typeof schema>,
  options: RunnerOptions
): Promise<RunnerStats> {
  const startTime = Date.now();
  const sourceId = options.source || getImportSource();
  const orderSuffix = operationSuffix(options);
  const operation = `import_${options.type}${orderSuffix}`;

  console.log(`\n========================================`);
  console.log(`▶ Starting import for: ${options.type.toUpperCase()}`);
  console.log(`  Source: ${sourceId.toUpperCase()}`);
  console.log(`  Limit: ${options.limit ?? "unlimited"}`);
  console.log(`  Order: ${options.order ?? "popular"}`);
  console.log(`  Resume: ${options.resume ? "yes" : "no"}`);
  console.log(`  Dry Run: ${options.dryRun ? "yes" : "no"}`);
  if (options.type === "novel") {
    console.log(
      `  Novel Subtype: ${options.novelSubtype ?? "both (lightnovel + novel)"}`
    );
  }
  console.log(`========================================\n`);

  // 1. Create pipeline_run entry
  const [runRecord] = await db
    .insert(schema.pipelineRuns)
    .values({
      source: sourceId,
      command: operation,
      status: "running",
      stats: {
        source: sourceId,
        type: options.type,
        limit: options.limit,
        dryRun: options.dryRun,
        resume: options.resume,
        order: options.order ?? "popular",
        novelSubtype:
          options.novelSubtype ??
          (options.type === "novel" ? "both" : undefined),
      },
    })
    .returning({ id: schema.pipelineRuns.id });

  const runId = runRecord.id;

  const adapter = createSourceAdapter({
    source: sourceId,
    order: options.order,
    onExtractionError: async ({ externalId, mediaType, error }) => {
      await recordIngestionError(db, {
        source: sourceId,
        externalId,
        mediaType,
        errorStage: "extract",
        errorMessage: error.message,
        pipelineRunId: runId,
      });
    },
  });

  let totalProcessed = 0;
  let totalCreated = 0;
  let totalUpdated = 0;
  let totalQueued = 0;
  let totalSkipped = 0;
  let totalFailed = 0;

  const passes: Array<{
    operation: string;
    subtype?: "lightnovel" | "novel";
    targetCount?: number;
  }> = [];

  if (options.type === "novel") {
    if (options.novelSubtype && options.novelSubtype !== "both") {
      passes.push({
        operation: `import_novel_${options.novelSubtype}${orderSuffix}`,
        subtype: options.novelSubtype,
        targetCount: options.limit,
      });
    } else {
      const half1 = options.limit ? Math.ceil(options.limit / 2) : undefined;
      const half2 = options.limit ? Math.floor(options.limit / 2) : undefined;
      passes.push(
        {
          operation: `import_novel_lightnovel${orderSuffix}`,
          subtype: "lightnovel",
          targetCount: half1,
        },
        {
          operation: `import_novel_novel${orderSuffix}`,
          subtype: "novel",
          targetCount: half2,
        }
      );
    }
  } else {
    passes.push({
      operation,
      targetCount: options.limit,
    });
  }

  try {
    for (const pass of passes) {
      let startPage = 1;
      let passProcessed = 0;

      if (options.resume) {
        const cp = await getCheckpoint(db, sourceId, pass.operation);
        if (cp) {
          startPage = cp.page;
          console.log(`📍 Resuming ${pass.operation} from page ${startPage}`);
        }
      }

      let currentPage = startPage;
      let hasMore = true;

      while (hasMore) {
        if (pass.targetCount && passProcessed >= pass.targetCount) {
          console.log(
            `\n Target limit of ${pass.targetCount} items reached for ${pass.subtype || options.type}.`
          );
          break;
        }

        console.log(
          `[Page ${currentPage}] Fetching ${pass.subtype || options.type}...`
        );
        let items: Array<JikanAnimeItem | JikanMangaItem> = [];

        if (options.type === "anime") {
          const res = await adapter.fetchAnime(currentPage, 25);
          items = res.data;
          hasMore = res.pagination.has_next_page;
        } else if (options.type === "manga") {
          const res = await adapter.fetchManga(currentPage, 25);
          items = res.data;
          hasMore = res.pagination.has_next_page;
        } else if (options.type === "manhwa") {
          const res = await adapter.fetchManhwa(currentPage, 25);
          items = res.data;
          hasMore = res.pagination.has_next_page;
        } else if (options.type === "novel") {
          const res = await adapter.fetchNovel(currentPage, 25, pass.subtype);
          items = res.data;
          hasMore = res.pagination.has_next_page;
        }

        if (items.length === 0) {
          console.log(
            `[Page ${currentPage}] No items returned. Ending pagination for ${pass.subtype || options.type}.`
          );
          break;
        }

        for (const item of items) {
          if (pass.targetCount && passProcessed >= pass.targetCount) {
            break;
          }

          const externalId = String(item.mal_id);
          passProcessed += 1;
          totalProcessed += 1;

          // 1. Normalize
          let normalized: NormalizedTitle | null = null;
          if (options.type === "anime") {
            normalized = normalizeAnime(item as JikanAnimeItem, sourceId);
          } else if (options.type === "manga") {
            normalized = normalizeManga(
              item as JikanMangaItem,
              "manga",
              sourceId
            );
          } else if (options.type === "manhwa") {
            normalized = normalizeManga(
              item as JikanMangaItem,
              "manhwa",
              sourceId
            );
          } else if (options.type === "novel") {
            normalized = normalizeNovel(item as JikanMangaItem, sourceId);
          }

          if (!normalized) {
            console.log(
              `  ⏭ [Skip Adult/Filtered] MAL #${externalId}: ${item.title}`
            );
            totalSkipped += 1;
            continue;
          }

          if (options.dryRun) {
            console.log(
              `  🔍 [DRY RUN] Would persist: "${normalized.title}" (${normalized.year ?? "N/A"})`
            );
            totalCreated += 1;
            continue;
          }

          // 2. Resolve
          const resolution = await resolveTitle(db, {
            normalized,
            provider: sourceId,
            externalId,
          });

          // 3. Persist
          const persistRes = await persistTitle(db, {
            sourceId,
            externalId,
            rawPayload: item,
            normalized,
            resolution,
            pipelineRunId: runId,
          });

          if (persistRes.success) {
            if (persistRes.action === "created") {
              totalCreated += 1;
              console.log(
                `  ✓ [Created] "${normalized.title}" (${normalized.slug})`
              );
            } else if (persistRes.action === "updated") {
              totalUpdated += 1;
              console.log(
                `  ↻ [Updated] "${normalized.title}" (${normalized.slug})`
              );
            } else if (persistRes.action === "queued") {
              totalQueued += 1;
              console.log(`  ⚠ [Queued Review] "${normalized.title}"`);
            }
          } else {
            totalFailed += 1;
            console.error(
              `  ✗ [Failed] "${normalized.title}": ${persistRes.error}`
            );
          }
        }

        // Save checkpoint after each page
        if (!options.dryRun) {
          const cpData: CheckpointData = {
            page: currentPage + 1,
            totalProcessed,
            totalSucceeded: totalCreated + totalUpdated,
            totalFailed,
            totalSkipped,
          };
          await saveCheckpoint(db, sourceId, pass.operation, cpData);
        }

        currentPage += 1;
      }
    }

    // Complete run
    const durationMs = Date.now() - startTime;
    await db
      .update(schema.pipelineRuns)
      .set({
        status: "completed",
        stats: {
          itemsProcessed: totalProcessed,
          itemsSucceeded: totalCreated + totalUpdated,
          itemsFailed: totalFailed,
          itemsSkipped: totalSkipped,
          durationMs,
        },
        completedAt: sql`now()`,
      })
      .where(eq(schema.pipelineRuns.id, runId));

    console.log(
      `\n🎉 Pipeline completed in ${(durationMs / 1000).toFixed(2)}s`
    );
    console.log(`  Total Processed: ${totalProcessed}`);
    console.log(`  Created: ${totalCreated}`);
    console.log(`  Updated: ${totalUpdated}`);
    console.log(`  Queued: ${totalQueued}`);
    console.log(`  Skipped (Adult): ${totalSkipped}`);
    console.log(`  Failed: ${totalFailed}\n`);

    return {
      runId,
      type: options.type,
      totalFetched: totalProcessed,
      totalCreated,
      totalUpdated,
      totalQueued,
      totalSkipped,
      totalFailed,
      durationMs,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(`\n❌ Pipeline crashed: ${errMsg}`);

    await db
      .update(schema.pipelineRuns)
      .set({
        status: "failed",
        stats: {
          itemsProcessed: totalProcessed,
          itemsSucceeded: totalCreated + totalUpdated,
          itemsFailed: totalFailed,
          itemsSkipped: totalSkipped,
        },
        errorLog: errMsg,
        completedAt: sql`now()`,
      })
      .where(eq(schema.pipelineRuns.id, runId));

    throw err;
  }
}
