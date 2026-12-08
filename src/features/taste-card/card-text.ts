/**
 * Pure function building the "copy as text" string from Taste Card data and section toggles.
 * Formats clean, plain text with no markdown tricks.
 */

import type { TasteTitleResult } from "./taste-title";
import { getProductionHost } from "@/features/seo/rules";

export interface CardSectionToggles {
  header: boolean;
  tasteTitle: boolean;
  topPicks: boolean;
  genres: boolean;
  verdicts: boolean;
  stats: boolean;
  tasteCircle: boolean;
  badges?: boolean;
}

export interface CardTextData {
  displayName: string;
  username: string;
  memberSinceFormatted: string; // e.g. "Nov 2026"
  totalRatings: number;
  totalReviews: number;
  verdictPercentages: {
    skip: number;
    not_for_me: number;
    one_time: number;
    solid: number;
    masterpiece: number;
    goated: number;
  };
  tasteTitle: TasteTitleResult;
  selectedPicks: string[];
  topGenres: string[];
  bestMatchPercent: number | null;
  badges?: string[];
  siteUrl?: string | null;
}

export function generateCardText(
  data: CardTextData,
  toggles: CardSectionToggles
): string {
  const lines: string[] = [];

  // 1. Header
  if (toggles.header) {
    lines.push(`${data.displayName} (@${data.username}) on Kanon Light`);
  }

  // 2. Taste Title
  if (toggles.tasteTitle && data.tasteTitle) {
    lines.push(`${data.tasteTitle.title} — "${data.tasteTitle.sentence}"`);
  }

  // 3. Top Picks
  if (toggles.topPicks && data.selectedPicks.length > 0) {
    lines.push(`Top Picks: ${data.selectedPicks.join(", ")}`);
  }

  // 4. Favourite Genres
  if (toggles.genres && data.topGenres.length > 0) {
    lines.push(`Top Genres: ${data.topGenres.join(", ")}`);
  }

  // 5. Verdict Distribution
  if (toggles.verdicts) {
    const v = data.verdictPercentages;
    lines.push(
      `Verdicts: Goated ${v.goated}% • Masterpiece ${v.masterpiece}% • Solid ${v.solid}% • One Time ${v.one_time}% • Not for Me ${v.not_for_me}% • Skip ${v.skip}%`
    );
  }

  // 6. Stats Row
  if (toggles.stats) {
    lines.push(
      `Stats: ${data.totalRatings} rated • ${data.totalReviews} reviews • Joined ${data.memberSinceFormatted}`
    );
  }

  // 7. Taste Circle
  if (toggles.tasteCircle && data.bestMatchPercent !== null) {
    lines.push(`Taste Circle: ${data.bestMatchPercent}% best match`);
  }

  // 8. Badges
  if (toggles.badges && data.badges && data.badges.length > 0) {
    lines.push(`Badges: ${data.badges.join(" • ")}`);
  }

  // 9. Footer (production host only if configured; drop line when none or dev default)
  const productionHost = getProductionHost(data.siteUrl);
  if (productionHost) {
    lines.push(productionHost);
  }

  return lines.join("\n\n");
}
