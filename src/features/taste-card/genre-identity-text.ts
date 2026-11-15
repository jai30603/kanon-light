/**
 * Pure function building the "copy as text" string for Genre Identity cards.
 * Formats clean, plain text with no markdown tricks and adheres strictly to getProductionHost rules.
 */

import { getProductionHost } from "@/features/seo/rules";
import type { GenreIdentityResult } from "./genre-identity";

export interface GenreIdentityTextData {
  displayName: string;
  username: string;
  memberSinceFormatted: string;
  totalRatings: number;
  genreIdentity: GenreIdentityResult;
  siteUrl?: string | null;
}

export interface GenreIdentityTextToggles {
  header: boolean;
  headline: boolean;
  topGenres: boolean;
  highlights: boolean;
  stats: boolean;
}

export function generateGenreIdentityText(
  data: GenreIdentityTextData,
  toggles: GenreIdentityTextToggles
): string {
  const lines: string[] = [];

  // 1. Header
  if (toggles.header) {
    lines.push(`${data.displayName} (@${data.username}) on Kanon Light`);
  }

  // 2. Headline
  if (toggles.headline && data.genreIdentity.sentence) {
    lines.push(`My Genre Identity — "${data.genreIdentity.sentence}"`);
  }

  // 3. Top Genres
  if (toggles.topGenres && data.genreIdentity.topGenres.length > 0) {
    const genreList = data.genreIdentity.topGenres
      .map((g) => `${g.name} (${g.count} titles, ${g.sharePercent}%)`)
      .join(", ");
    lines.push(`Top Genres: ${genreList}`);
  }

  // 4. Highlights (Strongest / Toughest)
  if (
    toggles.highlights &&
    data.genreIdentity.strongest &&
    data.genreIdentity.toughest
  ) {
    lines.push(
      `Strongest: ${data.genreIdentity.strongest.name} (${data.genreIdentity.strongest.verdictAvg}/4 avg) • Toughest on: ${data.genreIdentity.toughest.name} (${data.genreIdentity.toughest.verdictAvg}/4 avg)`
    );
  }

  // 5. Stats Row
  if (toggles.stats) {
    lines.push(
      `Stats: ${data.totalRatings} rated • ${data.genreIdentity.distinctGenres} distinct genres • Joined ${data.memberSinceFormatted}`
    );
  }

  // 6. Footer (production host only if configured; drop line when none or dev default)
  const productionHost = getProductionHost(data.siteUrl);
  if (productionHost) {
    lines.push(productionHost);
  }

  return lines.join("\n\n");
}
