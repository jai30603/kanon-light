import { and, desc, eq } from "drizzle-orm";
import { getImporterDb, closeImporterDb, schema } from "../db";
import { runPipeline, type ImportType } from "../pipeline/runner";
import { runQualityAudit } from "./quality";
import { ingestAnnRss, parseAnnRssFeed, ANN_RSS_URL } from "../adapters/rss";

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

async function runSample(dryRun: boolean) {
  const db = getImporterDb();
  console.log(
    "▶ Running Stage A Sample Import (10 Anime, 5 Manga, 5 Manhwa)..."
  );

  await runPipeline(db, { type: "anime", limit: 10, dryRun });
  await runPipeline(db, { type: "manga", limit: 5, dryRun });
  await runPipeline(db, { type: "manhwa", limit: 5, dryRun });

  await closeImporterDb();
  console.log("\n✨ Sample import finished!");
}

async function runSmall(flags: Record<string, string | boolean>) {
  const db = getImporterDb();
  const limit = flags.limit ? Number(flags.limit) : 300;
  const resume = Boolean(flags.resume);
  const dryRun = Boolean(flags.dryRun);
  const targetType = flags.type as ImportType | undefined;

  if (targetType) {
    await runPipeline(db, { type: targetType, limit, resume, dryRun });
  } else {
    await runPipeline(db, { type: "anime", limit, resume, dryRun });
    await runPipeline(db, { type: "manga", limit, resume, dryRun });
    await runPipeline(db, { type: "manhwa", limit, resume, dryRun });
  }

  await closeImporterDb();
  console.log("\n✨ Small batch import finished!");
}

async function runStreamingImport(dryRun: boolean) {
  const db = getImporterDb();
  console.log("\n▶ Running Streaming Links Import for Catalog Anime...");

  // Find all anime in catalog with Jikan external_id
  const animeTitles = await db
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
        eq(schema.externalIds.provider, "jikan")
      )
    );

  console.log(`Found ${animeTitles.length} anime titles in catalog.`);

  const { JikanAdapter } = await import("../adapters/jikan");
  const adapter = new JikanAdapter();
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
                  sourceId: "jikan",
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

async function runTrailersImport(dryRun: boolean) {
  const db = getImporterDb();
  console.log("\n▶ Running Trailers Import for Catalog Anime...");

  // Find all anime in catalog with Jikan external_id
  const animeTitles = await db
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
        eq(schema.externalIds.provider, "jikan")
      )
    );

  console.log(`Found ${animeTitles.length} anime titles in catalog.`);

  const { JikanAdapter } = await import("../adapters/jikan");
  const { extractYoutubeId } = await import("../pipeline/normalize");
  const adapter = new JikanAdapter();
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

      case "import:streaming":
      case "streaming":
        await runStreamingImport(dryRun);
        break;

      case "import:sample":
      case "sample":
        await runSample(dryRun);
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
  import:sample       Import top 10 anime, 5 manga, 5 manhwa
  import:small        Import up to 300 per type (or specify --limit N)
  quality             Run database integrity and quality audit
  runs                View recent pipeline execution history

Options:
  --dry-run           Preview normalization & resolution without writing to database
  --limit <number>    Limit maximum titles to import
  --resume            Resume from last saved checkpoint
  --type <type>       Limit to 'anime', 'manga', or 'manhwa'
        `);
        break;
    }
  } catch (error) {
    console.error("\n❌ Importer CLI failed:", error);
    process.exit(1);
  }
}

main();
