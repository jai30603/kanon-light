import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getImporterDb, closeImporterDb, schema } from "../db";
import { runPipeline, type ImportType } from "../pipeline/runner";
import { runQualityAudit } from "./quality";
import { ingestAnnRss, parseAnnRssFeed, ANN_RSS_URL } from "../adapters/rss";
import {
  createSourceAdapter,
  getImportSource,
  type ImportSourceType,
} from "../adapters";
import {
  buildDeleteRelationsQuery,
  buildInsertRelationsQuery,
  buildMarkRelationsCheckedQuery,
  buildPendingRelationTitlesQuery,
  buildRelationsTableExistsQuery,
  parseRelations,
} from "../../../src/features/franchise/relations";

function parseArgs() {
  const args = process.argv.slice(2);
  const command = args[0] || "help";
  const flags: Record<string, string | boolean> = {};

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    }
  }

  return { command, flags };
}

async function listRuns() {
  const db = getImporterDb();
  console.log("\n========================================");
  console.log("📜 Pipeline Runs History");
  console.log("========================================\n");

  const runs = await db
    .select()
    .from(schema.pipelineRuns)
    .orderBy(desc(schema.pipelineRuns.startedAt))
    .limit(20);

  if (runs.length === 0) {
    console.log("No pipeline runs recorded yet.");
  } else {
    for (const r of runs) {
      const stats = (r.stats as Record<string, unknown>) || {};
      console.log(`ID: ${r.id}`);
      console.log(`  Source/Cmd: ${r.source} / ${r.command}`);
      console.log(`  Status:     ${r.status.toUpperCase()}`);
      console.log(
        `  Processed:  ${stats.itemsProcessed ?? 0} (Success: ${stats.itemsSucceeded ?? 0}, Failed: ${stats.itemsFailed ?? 0}, Skipped: ${stats.itemsSkipped ?? 0})`
      );
      console.log(`  Started:    ${r.startedAt.toISOString()}`);
      console.log(
        `  Completed:  ${r.completedAt ? r.completedAt.toISOString() : "in progress / incomplete"}`
      );
      console.log(`----------------------------------------`);
    }
  }

  await closeImporterDb();
}

async function runSample(dryRun: boolean, source?: ImportSourceType) {
  const db = getImporterDb();
  const activeSource = source || getImportSource();
  console.log(
    `▶ Running Stage A Sample Import (${activeSource.toUpperCase()}) (10 Anime, 5 Manga, 5 Manhwa)...`
  );

  await runPipeline(db, {
    type: "anime",
    limit: 10,
    dryRun,
    source: activeSource,
  });
  await runPipeline(db, {
    type: "manga",
    limit: 5,
    dryRun,
    source: activeSource,
  });
  await runPipeline(db, {
    type: "manhwa",
    limit: 5,
    dryRun,
    source: activeSource,
  });

  await closeImporterDb();
  console.log("\n✨ Sample import finished!");
}

async function runSmall(flags: Record<string, string | boolean>) {
  const db = getImporterDb();
  // --limit all removes the cap; --order newest walks newest titles first.
  // --refresh: a short newest-first pass (default 200 per type) with its own
  // checkpoint, for new announcements and status changes after the backfill.
  const refresh = Boolean(flags.refresh);
  const limit =
    flags.limit === "all"
      ? undefined
      : flags.limit
        ? Number(flags.limit)
        : refresh
          ? 200
          : 300;
  const order = refresh || flags.order === "newest" ? "newest" : "popular";
  const resume = refresh ? false : Boolean(flags.resume);
  const dryRun = Boolean(flags.dryRun);
  const targetType = flags.type as ImportType | undefined;
  const novelSubtype = flags.subtype as "lightnovel" | "novel" | undefined;
  const source = flags.source
    ? (String(flags.source).toLowerCase().trim() as ImportSourceType)
    : getImportSource();

  if (targetType) {
    await runPipeline(db, {
      type: targetType,
      limit,
      resume,
      dryRun,
      source,
      novelSubtype,
      order,
      refresh,
    });
  } else {
    await runPipeline(db, {
      type: "anime",
      limit,
      resume,
      dryRun,
      source,
      order,
      refresh,
    });
    await runPipeline(db, {
      type: "manga",
      limit,
      resume,
      dryRun,
      source,
      order,
      refresh,
    });
    await runPipeline(db, {
      type: "manhwa",
      limit,
      resume,
      dryRun,
      source,
      order,
      refresh,
    });
    await runPipeline(db, {
      type: "novel",
      limit,
      resume,
      dryRun,
      source,
      novelSubtype,
      order,
      refresh,
    });
  }

  await closeImporterDb();
  console.log("\n✨ Small batch import finished!");
}

async function runStreamingImport(dryRun: boolean) {
  const db = getImporterDb();
  const activeSource = getImportSource();
  console.log(
    `\n▶ Running Streaming Links Import for Catalog Anime using ${activeSource.toUpperCase()}...`
  );

  // Find all anime in catalog with Tenrai or Jikan external_id
  const animeRows = await db
    .select({
      id: schema.titles.id,
      title: schema.titles.title,
      externalId: schema.externalIds.externalId,
    })
    .from(schema.titles)
    .innerJoin(
      schema.externalIds,
      eq(schema.titles.id, schema.externalIds.titleId)
    )
    .where(
      and(
        eq(schema.titles.type, "anime"),
        eq(schema.externalIds.domain, "screen"),
        inArray(schema.externalIds.provider, ["tenrai", "jikan"])
      )
    );

  const seenIds = new Set<string>();
  const animeTitles = animeRows.filter((t) => {
    if (seenIds.has(t.id)) return false;
    seenIds.add(t.id);
    return true;
  });

  console.log(`Found ${animeTitles.length} anime titles in catalog.`);

  const adapter = createSourceAdapter({ source: activeSource });
  let totalLinksSaved = 0;
  let titlesWithLinks = 0;

  for (const t of animeTitles) {
    const malId = parseInt(t.externalId, 10);
    if (isNaN(malId)) continue;

    try {
      console.log(
        `Fetching streaming links for "${t.title}" (MAL ID: ${malId})...`
      );
      const animeData = await adapter.fetchAnimeById(malId);
      const streaming = animeData.streaming || [];

      console.log(`  Found ${streaming.length} official streaming links.`);

      if (streaming.length > 0) {
        titlesWithLinks++;
        if (!dryRun) {
          for (const s of streaming) {
            if (s.name && s.url) {
              await db
                .insert(schema.titleStreamingLinks)
                .values({
                  titleId: t.id,
                  platformName: s.name.trim(),
                  url: s.url.trim(),
                  sourceId: activeSource,
                })
                .onConflictDoNothing();
              totalLinksSaved++;
            }
          }
        }
      }
    } catch (err) {
      console.warn(
        `  Failed to fetch streaming for "${t.title}":`,
        err instanceof Error ? err.message : err
      );
    }
  }

  await closeImporterDb();
  console.log(
    `\n✨ Streaming links import completed! ${totalLinksSaved} links saved across ${titlesWithLinks}/${animeTitles.length} anime titles.`
  );
}

/**
 * Fetches franchise links (Sequel, Prequel, Adaptation, ...) for catalog
 * titles and stores them in title_relations (migration 0039). Never-checked
 * titles go first, then titles not checked for 30 days. Exits quietly
 * while 0039 isn't applied, so the scheduled import doesn't loop on it.
 */
async function runRelationsImport(flags: Record<string, string | boolean>) {
  const db = getImporterDb();
  const dryRun = Boolean(flags["dry-run"] || flags.dryRun);
  const limitFlag = flags.limit;
  const limit =
    limitFlag === "all"
      ? 100000
      : Math.max(1, Number.parseInt(String(limitFlag ?? "300"), 10) || 300);
  const types =
    typeof flags.type === "string" ? [flags.type.toLowerCase().trim()] : [];

  const [exists] = (await db.execute(
    buildRelationsTableExistsQuery()
  )) as unknown as { ok: boolean }[];
  if (!exists?.ok) {
    console.log(
      "\nℹ title_relations doesn't exist yet. Apply drizzle/0039_title_relations.sql, then run this again."
    );
    await closeImporterDb();
    return;
  }

  const pending = (await db.execute(
    buildPendingRelationTitlesQuery({ limit, types })
  )) as unknown as {
    title_id: string;
    title: string;
    type: string;
    external_id: string;
    domain: string;
  }[];
  console.log(
    `\n▶ Fetching franchise links for ${pending.length} titles${dryRun ? " (dry run)" : ""}...`
  );

  const adapter = createSourceAdapter({ source: getImportSource() });
  let saved = 0;
  let failed = 0;
  for (const t of pending) {
    const malId = Number.parseInt(t.external_id, 10);
    const kind = t.domain === "screen" ? "anime" : "manga";
    try {
      const rows = parseRelations(await adapter.fetchRelations(kind, malId));
      if (dryRun) {
        console.log(`  ${t.title}: ${rows.length} links`);
        continue;
      }
      await db.transaction(async (tx) => {
        await tx.execute(buildDeleteRelationsQuery(t.title_id));
        if (rows.length > 0) {
          await tx.execute(buildInsertRelationsQuery(t.title_id, rows));
        }
        await tx.execute(
          buildMarkRelationsCheckedQuery(t.title_id, rows.length)
        );
      });
      saved += rows.length;
    } catch (err) {
      failed++;
      console.warn(
        `  Failed to fetch links for "${t.title}":`,
        err instanceof Error ? err.message : err
      );
    }
  }

  await closeImporterDb();
  console.log(
    `\n✨ Franchise links done: ${saved} links saved for ${pending.length - failed}/${pending.length} titles.`
  );
}

async function runTrailersImport(dryRun: boolean) {
  const db = getImporterDb();
  const activeSource = getImportSource();
  console.log(
    `\n▶ Running Trailers Import for Catalog Anime using ${activeSource.toUpperCase()}...`
  );

  // Find all anime in catalog with Tenrai or Jikan external_id
  const animeRows = await db
    .select({
      id: schema.titles.id,
      title: schema.titles.title,
      externalId: schema.externalIds.externalId,
    })
    .from(schema.titles)
    .innerJoin(
      schema.externalIds,
      eq(schema.titles.id, schema.externalIds.titleId)
    )
    .where(
      and(
        eq(schema.titles.type, "anime"),
        eq(schema.externalIds.domain, "screen"),
        inArray(schema.externalIds.provider, ["tenrai", "jikan"])
      )
    );

  const seenIds = new Set<string>();
  const animeTitles = animeRows.filter((t) => {
    if (seenIds.has(t.id)) return false;
    seenIds.add(t.id);
    return true;
  });

  console.log(`Found ${animeTitles.length} anime titles in catalog.`);

  const { extractYoutubeId } = await import("../pipeline/normalize");
  const adapter = createSourceAdapter({ source: activeSource });
  let titlesWithTrailers = 0;

  for (const t of animeTitles) {
    const malId = parseInt(t.externalId, 10);
    if (isNaN(malId)) continue;

    try {
      console.log(`Fetching trailer for "${t.title}" (MAL ID: ${malId})...`);
      const animeData = await adapter.fetchAnimeById(malId);
      const ytId = extractYoutubeId(animeData.trailer);

      if (ytId) {
        titlesWithTrailers++;
        console.log(`  Found YouTube Trailer ID: ${ytId}`);
        if (!dryRun) {
          await db
            .update(schema.titles)
            .set({
              trailerYoutubeId: ytId,
              trailerFirstSeenAt: sql`COALESCE(${schema.titles.trailerFirstSeenAt}, now())`,
            })
            .where(eq(schema.titles.id, t.id));
        }
      } else {
        console.log(`  No trailer available.`);
      }
    } catch (err) {
      console.warn(
        `  Failed to fetch trailer for "${t.title}":`,
        err instanceof Error ? err.message : err
      );
    }
  }

  await closeImporterDb();
  console.log(
    `\n✨ Trailers import completed! ${titlesWithTrailers}/${animeTitles.length} anime titles populated with YouTube trailer IDs.`
  );
}

async function runNewsImport(dryRun = false) {
  console.log("\n========================================");
  console.log("📰 Anime News Network (ANN) RSS Ingestion");
  console.log("========================================\n");

  const db = getImporterDb();
  try {
    if (dryRun) {
      console.log(
        "[Dry Run] Fetching and parsing RSS feed without writing to database..."
      );
      const res = await fetch(ANN_RSS_URL, {
        headers: { "User-Agent": "KanonLight-News-Importer/1.0" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      const xml = await res.text();
      const items = parseAnnRssFeed(xml);
      console.log(`\n✅ Successfully parsed ${items.length} news items:`);
      items.slice(0, 5).forEach((item, idx) => {
        console.log(`\n[${idx + 1}] ${item.headline}`);
        console.log(`    Date:    ${item.publishedAt.toISOString()}`);
        console.log(`    URL:     ${item.sourceUrl}`);
        console.log(`    Excerpt: ${item.excerpt?.slice(0, 100)}...`);
      });
      return;
    }

    const result = await ingestAnnRss(db);
    console.log(`\n✅ RSS Ingestion Complete:`);
    console.log(`   Fetched from feed:  ${result.totalFetched}`);
    console.log(`   New items inserted: ${result.insertedCount}`);
    console.log(`   Duplicates skipped: ${result.skippedCount}`);

    console.log("\nSample of fetched headlines:");
    result.items.slice(0, 5).forEach((item, idx) => {
      console.log(`   [${idx + 1}] ${item.headline}`);
    });
  } finally {
    await closeImporterDb();
  }
}

async function main() {
  const { command, flags } = parseArgs();
  const dryRun = Boolean(flags["dry-run"] || flags.dryRun);

  try {
    switch (command) {
      case "import:news":
      case "news":
        await runNewsImport(dryRun);
        break;

      case "import:trailers":
      case "trailers":
        await runTrailersImport(dryRun);
        break;

      case "import:relations":
      case "relations":
        await runRelationsImport(flags);
        break;

      case "import:streaming":
      case "streaming":
        await runStreamingImport(dryRun);
        break;

      case "import:sample":
      case "sample":
        await runSample(
          dryRun,
          flags.source
            ? (String(flags.source).toLowerCase().trim() as ImportSourceType)
            : undefined
        );
        break;

      case "import:small":
      case "small":
        await runSmall(flags);
        break;

      case "quality":
        await runQualityAudit();
        break;

      case "runs":
        await listRuns();
        break;

      default:
        console.log(`
Kanon Light Catalog Importer CLI

Usage:
  tsx src/cli/index.ts <command> [options]

Commands:
  import:news         Import/sync RSS news from Anime News Network
  import:streaming    Import/sync official streaming links for catalog anime
  import:relations    Fetch franchise links (seasons, adaptations) for catalog
                      titles; 300 per run by default (--limit N | all)
  import:sample       Import top 10 anime, 5 manga, 5 manhwa
  import:small        Import up to 300 per type (or specify --limit N)
  quality             Run database integrity and quality audit
  runs                View recent pipeline execution history

Options:
  --dry-run           Preview normalization & resolution without writing to database
  --limit <number>    Limit maximum titles to import ("all" for no limit)
  --order newest      Import newest titles first (Tenrai only)
  --resume            Resume from last saved checkpoint
  --refresh           Re-import the newest titles (default 200 per type) on a
                      separate checkpoint, without moving a running backfill
  --type <type>       Limit to 'anime', 'manga', 'manhwa', or 'novel'
        `);
        break;
    }
  } catch (error) {
    console.error("\n❌ Importer CLI failed:", error);
    process.exit(1);
  }
}

main();
