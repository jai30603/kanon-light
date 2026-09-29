import { desc } from "drizzle-orm";
import { getImporterDb, closeImporterDb } from "../db";
import * as schema from "@/db/schema";
import { runPipeline, type ImportType } from "../pipeline/runner";
import { runQualityAudit } from "./quality";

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

async function main() {
  const { command, flags } = parseArgs();
  const dryRun = Boolean(flags["dry-run"] || flags.dryRun);

  try {
    switch (command) {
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
