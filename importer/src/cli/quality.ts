import { sql } from "drizzle-orm";
import { getImporterDb, closeImporterDb } from "../db";

export async function runQualityAudit() {
  const db = getImporterDb();
  console.log("\n========================================");
  console.log("🔍 Running Catalog Quality Audit...");
  console.log("========================================\n");

  let totalIssues = 0;

  // 1. Check duplicate external_ids (scoped by domain)
  const dupExternal = await db.execute(sql`
    SELECT provider, external_id, domain, count(*) as count
    FROM external_ids
    GROUP BY provider, external_id, domain
    HAVING count(*) > 1;
  `);
  if (dupExternal.length > 0) {
    console.error(`❌ Duplicate external_ids found: ${dupExternal.length}`);
    totalIssues += dupExternal.length;
  } else {
    console.log(`✓ External IDs: No duplicates found.`);
  }

  // 2. Check duplicate slugs in titles
  const dupSlugs = await db.execute(sql`
    SELECT slug, count(*) as count
    FROM titles
    GROUP BY slug
    HAVING count(*) > 1;
  `);
  if (dupSlugs.length > 0) {
    console.error(`❌ Duplicate title slugs found: ${dupSlugs.length}`);
    totalIssues += dupSlugs.length;
  } else {
    console.log(`✓ Title Slugs: All unique.`);
  }

  // 3. Orphan links check
  const orphanGenres = await db.execute(sql`
    SELECT count(*) as count
    FROM title_genres tg
    LEFT JOIN titles t ON tg.title_id = t.id
    LEFT JOIN genres g ON tg.genre_id = g.id
    WHERE t.id IS NULL OR g.id IS NULL;
  `);
  const orphanGenreCount = Number(orphanGenres[0]?.count ?? 0);
  if (orphanGenreCount > 0) {
    console.error(`❌ Orphan title_genres links: ${orphanGenreCount}`);
    totalIssues += orphanGenreCount;
  } else {
    console.log(`✓ Title-Genre relations: No orphan links.`);
  }

  const orphanStudios = await db.execute(sql`
    SELECT count(*) as count
    FROM title_studios ts
    LEFT JOIN titles t ON ts.title_id = t.id
    LEFT JOIN studios s ON ts.studio_id = s.id
    WHERE t.id IS NULL OR s.id IS NULL;
  `);
  const orphanStudioCount = Number(orphanStudios[0]?.count ?? 0);
  if (orphanStudioCount > 0) {
    console.error(`❌ Orphan title_studios links: ${orphanStudioCount}`);
    totalIssues += orphanStudioCount;
  } else {
    console.log(`✓ Title-Studio relations: No orphan links.`);
  }

  // 4. Invalid enums / bad status/type
  const invalidTypes = await db.execute(sql`
    SELECT count(*) as count
    FROM titles
    WHERE type NOT IN ('anime', 'manga', 'manhwa', 'novel');
  `);
  const invalidTypeCount = Number(invalidTypes[0]?.count ?? 0);
  if (invalidTypeCount > 0) {
    console.error(`❌ Titles with invalid type: ${invalidTypeCount}`);
    totalIssues += invalidTypeCount;
  } else {
    console.log(
      `✓ Title types: All valid ('anime', 'manga', 'manhwa', 'novel').`
    );
  }

  const invalidStatuses = await db.execute(sql`
    SELECT count(*) as count
    FROM titles
    WHERE status NOT IN ('finished', 'ongoing', 'upcoming', 'hiatus', 'cancelled', 'unknown');
  `);
  const invalidStatusCount = Number(invalidStatuses[0]?.count ?? 0);
  if (invalidStatusCount > 0) {
    console.error(`❌ Titles with invalid status: ${invalidStatusCount}`);
    totalIssues += invalidStatusCount;
  } else {
    console.log(`✓ Title statuses: All valid.`);
  }

  // 5. Bad numbers / dates
  const badNumbers = await db.execute(sql`
    SELECT count(*) as count
    FROM titles
    WHERE (episodes < 0)
       OR (chapters < 0)
       OR (volumes < 0)
       OR (duration_minutes < 0)
       OR (year IS NOT NULL AND (year < 1900 OR year > 2100));
  `);
  const badNumCount = Number(badNumbers[0]?.count ?? 0);
  if (badNumCount > 0) {
    console.error(
      `❌ Titles with negative counts or unreasonable years: ${badNumCount}`
    );
    totalIssues += badNumCount;
  } else {
    console.log(`✓ Numbers & Years: All within valid ranges.`);
  }

  // 6. Titles with no genres
  const noGenres = await db.execute(sql`
    SELECT count(*) as count
    FROM titles t
    LEFT JOIN title_genres tg ON t.id = tg.title_id
    WHERE tg.genre_id IS NULL;
  `);
  const noGenreCount = Number(noGenres[0]?.count ?? 0);
  if (noGenreCount > 0) {
    console.warn(`⚠ Titles without assigned genres: ${noGenreCount}`);
  } else {
    console.log(`✓ Genre coverage: All titles have at least one genre.`);
  }

  // 7. Overall counts
  const counts = await db.execute(sql`
    SELECT 
      (SELECT count(*) FROM titles) as titles_count,
      (SELECT count(*) FROM titles WHERE type = 'anime') as anime_count,
      (SELECT count(*) FROM titles WHERE type = 'manga') as manga_count,
      (SELECT count(*) FROM titles WHERE type = 'manhwa') as manhwa_count,
      (SELECT count(*) FROM titles WHERE type = 'novel') as novel_count,
      (SELECT count(*) FROM titles WHERE is_publishable = true) as published_count,
      (SELECT count(*) FROM titles WHERE is_publishable = false) as unpublished_count,
      (SELECT count(*) FROM genres) as genres_count,
      (SELECT count(*) FROM studios) as studios_count,
      (SELECT count(*) FROM people) as people_count,
      (SELECT count(*) FROM external_ids) as external_ids_count,
      (SELECT count(*) FROM review_queue WHERE resolved = false) as pending_review_count,
      (SELECT count(*) FROM ingestion_errors) as errors_count;
  `);

  console.log("\n--- Database Catalog Summary ---");
  console.log(`Titles (Total): ${counts[0]?.titles_count}`);
  console.log(`  - Anime:       ${counts[0]?.anime_count}`);
  console.log(`  - Manga:       ${counts[0]?.manga_count}`);
  console.log(`  - Manhwa:      ${counts[0]?.manhwa_count}`);
  console.log(`  - Novel:       ${counts[0]?.novel_count}`);
  console.log(`  - Published:   ${counts[0]?.published_count}`);
  console.log(`  - Unpublished: ${counts[0]?.unpublished_count}`);
  console.log(`Genres:          ${counts[0]?.genres_count}`);
  console.log(`Studios:         ${counts[0]?.studios_count}`);
  console.log(`People:          ${counts[0]?.people_count}`);
  console.log(`External IDs:    ${counts[0]?.external_ids_count}`);
  console.log(`Pending Review:  ${counts[0]?.pending_review_count}`);
  console.log(`Ingestion Errors:${counts[0]?.errors_count}`);
  console.log("--------------------------------\n");

  const titleRows = await db.execute(sql`
    SELECT t.type, t.title, t.slug, t.year, t.format, e.external_id, e.domain, e.provider
    FROM titles t
    LEFT JOIN external_ids e ON e.title_id = t.id
    ORDER BY t.type, t.title;
  `);
  console.log("--- Ingested Titles (Breakdown) ---");
  for (const row of titleRows) {
    console.log(
      `  [${row.type}] ${row.title} | format: ${row.format ?? "N/A"} | ID: ${row.external_id ?? "N/A"} (${row.domain ?? "N/A"}) | year: ${row.year ?? "N/A"}`
    );
  }
  console.log("-----------------------------------\n");

  // Check cross-domain external_id sharing
  const crossDomainRows = await db.execute(sql`
    SELECT provider, external_id, array_agg(DISTINCT domain) as domains, count(DISTINCT domain) as domain_count
    FROM external_ids
    GROUP BY provider, external_id
    HAVING count(DISTINCT domain) > 1;
  `);
  if (crossDomainRows.length > 0) {
    console.log(
      `ℹ Notice: ${crossDomainRows.length} external IDs exist across multiple domains (screen & print coexist cleanly):`
    );
    for (const r of crossDomainRows) {
      console.log(
        `  Provider: ${r.provider}, MAL ID: ${r.external_id}, Domains: ${(r.domains as string[]).join(", ")}`
      );
    }
  } else {
    console.log(
      "✓ Cross-Domain: No MAL ID collisions between screen and print."
    );
  }
  console.log("-----------------------------------\n");

  const errorsCount = Number(counts[0]?.errors_count ?? 0);
  if (errorsCount > 0) {
    const errorRows = await db.execute(sql`
      SELECT id, pipeline_run_id, source, external_id, media_type, error_stage, error_message, created_at
      FROM ingestion_errors
      ORDER BY created_at DESC
      LIMIT 20;
    `);
    console.log("--- Ingestion Errors Table Contents ---");
    for (const row of errorRows) {
      console.log(
        `  [${row.error_stage}] ID: ${row.external_id || "N/A"} (${row.media_type || "N/A"}) - ${row.error_message}`
      );
    }
    console.log("---------------------------------------\n");
  }

  if (totalIssues > 0) {
    console.error(`💥 Quality Audit FAILED with ${totalIssues} issue(s).`);
  } else {
    console.log(
      "✨ Quality Audit PASSED! All integrity constraints satisfied."
    );
  }

  await closeImporterDb();
  return totalIssues === 0;
}
