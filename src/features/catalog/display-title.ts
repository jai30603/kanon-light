import { sql } from "drizzle-orm";
import * as schema from "@/db/schema";

/**
 * The name shown for a title everywhere outside admin: the English title
 * when there is one, otherwise the original. Catalog pages map rows the same
 * way (`titleEnglish || title`), so feed, reviews, collections and
 * notifications now match them ("Attack on Titan", not "Shingeki no Kyojin").
 */
export function displayTitleSql() {
  return sql<string>`coalesce(nullif(${schema.titles.titleEnglish}, ''), ${schema.titles.title})`;
}
