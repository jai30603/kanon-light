import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { getCachedTasteCardConfigSetting, getCachedBadgesConfigSetting } from "@/features/admin/settings-query";
import { getFeaturedBadges } from "@/features/badges/queries";
import {
  getTasteCardData,
  type TasteCardData,
  type CandidatePick,
} from "./queries";

export type PublicCardTheme = "midnight" | "graphite" | "outline";
export type PublicCardSection =
  | "picks"
  | "genres"
  | "verdicts"
  | "stats"
  | "badges";

export const ALLOWED_PUBLIC_THEMES = new Set<PublicCardTheme>([
  "midnight",
  "graphite",
  "outline",
]);

export const ALLOWED_PUBLIC_SECTIONS = new Set<PublicCardSection>([
  "picks",
  "genres",
  "verdicts",
  "stats",
  "badges",
]);

export interface PublicCardOptions {
  theme: PublicCardTheme;
  sections: PublicCardSection[];
  selectedPickSlugs: string[];
  selectedPickIds: string[];
  switches: {
    showHeader: boolean;
    showTasteTitle: boolean;
    showTopPicks: boolean;
    showGenres: boolean;
    showVerdicts: boolean;
    showStats: boolean;
    showTasteCircle: boolean;
    showCredit: boolean;
    showBadges: boolean;
  };
}

export interface PublicTasteCardResult {
  data: TasteCardData;
  options: PublicCardOptions;
}

export type RawParamValue = string | string[] | undefined;
export type RawPublicCardParams =
  Record<string, RawParamValue> | URLSearchParams;

/**
 * Pure, deterministic parser for public taste card URL parameters.
 * - Whitelists theme ("midnight" | "graphite" | "outline", default "midnight").
 * - Whitelists sections ("picks", "genres", "verdicts", "stats", de-duplicated, defaults to all).
 * - Filters picks to max 3 slugs strictly matching candidate picks; defaults to top 3 candidates.
 * - Any unknown, invalid, or malformed parameter is safely ignored (never echoed back, never throws).
 */
export function parsePublicCardParams(
  rawParams?: RawPublicCardParams | null,
  candidates: CandidatePick[] = []
): PublicCardOptions {
  const getParam = (key: string): string | undefined => {
    if (!rawParams) return undefined;
    if (typeof (rawParams as URLSearchParams).get === "function") {
      return (rawParams as URLSearchParams).get(key) ?? undefined;
    }
    const val = (rawParams as Record<string, RawParamValue>)[key];
    if (Array.isArray(val)) return val[0];
    return val;
  };

  // 1. Theme
  const rawTheme = getParam("theme")?.toLowerCase().trim();
  const theme: PublicCardTheme =
    rawTheme && ALLOWED_PUBLIC_THEMES.has(rawTheme as PublicCardTheme)
      ? (rawTheme as PublicCardTheme)
      : "midnight";

  // 2. Sections
  const rawSections = getParam("sections");
  let sections: PublicCardSection[];

  if (rawSections === undefined) {
    // Default: all 4 sections enabled
    sections = ["picks", "genres", "verdicts", "stats"];
  } else {
    const tokens = rawSections
      .split(",")
      .map((s) => s.toLowerCase().trim())
      .filter((s): s is PublicCardSection =>
        ALLOWED_PUBLIC_SECTIONS.has(s as PublicCardSection)
      );
    // De-duplicate while preserving order
    sections = Array.from(new Set(tokens));
  }

  const sectionSet = new Set(sections);
  const switches = {
    showHeader: true,
    showTasteTitle: true,
    showTopPicks: sectionSet.has("picks"),
    showGenres: sectionSet.has("genres"),
    showVerdicts: sectionSet.has("verdicts"),
    showStats: sectionSet.has("stats"),
    showTasteCircle: false, // Strictly false on public cards
    showCredit: true,
    showBadges: sectionSet.has("badges"),
  };

  // 3. Picks: validate against user's candidate list
  const candidateBySlug = new Map<string, CandidatePick>();
  for (const c of candidates) {
    if (c.slug) {
      candidateBySlug.set(c.slug.toLowerCase().trim(), c);
    }
  }

  const rawPicks = getParam("picks");
  let chosenSlugs: string[] = [];

  if (rawPicks) {
    const requested = rawPicks
      .split(",")
      .map((s) => s.toLowerCase().trim())
      .filter(Boolean);

    for (const slug of requested) {
      if (candidateBySlug.has(slug) && !chosenSlugs.includes(slug)) {
        chosenSlugs.push(slug);
        if (chosenSlugs.length >= 3) break;
      }
    }
  }

  // Fallback if no valid picks supplied: take up to first 3 candidates
  if (chosenSlugs.length === 0) {
    chosenSlugs = candidates
      .map((c) => c.slug)
      .filter((s): s is string => Boolean(s))
      .slice(0, 3);
  }

  const selectedPickIds = chosenSlugs
    .map((slug) => candidateBySlug.get(slug)?.id)
    .filter((id): id is string => Boolean(id));

  return {
    theme,
    sections,
    selectedPickSlugs: chosenSlugs,
    selectedPickIds,
    switches,
  };
}

/**
 * Loads the public Taste Card for a given user if fully eligible.
 * Returns null if ANY eligibility requirement fails (identical null across all cases).
 *
 * Eligibility requirements:
 * 1. taste_card_config.enabled === true
 * 2. taste_card_config.publicPageEnabled === true
 * 3. User account exists
 * 4. User account is not private
 * 5. User account is not suspended
 * 6. User account has not opted out of search indexing (search_indexing_opt_out)
 * 7. User has >= minRatings publishable ratings
 */
export async function getPublicTasteCard(
  username: string,
  rawParams?: RawPublicCardParams | null
): Promise<PublicTasteCardResult | null> {
  const cleanUsername = username?.toLowerCase().trim();
  if (!cleanUsername) return null;

  try {
    // 1. Feature Flag & Kill Switch
    const settingRes = await getCachedTasteCardConfigSetting();
    const config = settingRes.value;

    if (!config.enabled || !config.publicPageEnabled) {
      return null;
    }

    // 2. Fetch User Profile (Privacy, Suspension, Opt-Out checks)
    const [profile] = await db
      .select({
        id: schema.profiles.id,
        username: schema.profiles.username,
        isPrivate: schema.profiles.isPrivate,
        isSuspended: schema.profiles.isSuspended,
        searchIndexingOptOut: schema.profiles.searchIndexingOptOut,
      })
      .from(schema.profiles)
      .where(eq(sql`lower(${schema.profiles.username})`, cleanUsername))
      .limit(1);

    if (!profile) {
      return null;
    }

    // Fail-closed privacy boundary: private, suspended, or opted-out accounts are never exposed
    if (
      profile.isPrivate ||
      profile.isSuspended ||
      profile.searchIndexingOptOut
    ) {
      return null;
    }

    // 3. Load Taste Card Data (Anonymous-safe: NO title_favorites, NO bestMatchPercent)
    const data = await getTasteCardData(profile.id, {
      includeBestMatch: false,
      publicCandidatesOnly: true,
    });

    if (!data) {
      return null;
    }

    // 4. Rating threshold check
    if (data.totalRatings < config.minRatings) {
      return null;
    }

    // 5. Parse public card parameters
    const options = parsePublicCardParams(rawParams, data.candidates);

    // 6. Badges section: only if sections param includes "badges" and badges are enabled in admin
    if (options.switches.showBadges) {
      const badgesConfigRes = await getCachedBadgesConfigSetting();
      if (badgesConfigRes.success && badgesConfigRes.value.enabled) {
        try {
          const featured = await getFeaturedBadges(profile.id);
          data.featuredBadges = featured.slice(0, 3).map((b) => ({
            key: b.key,
            name: b.name,
            icon: b.icon,
          }));
          if (data.featuredBadges.length === 0) {
            options.switches.showBadges = false;
          }
        } catch {
          data.featuredBadges = [];
          options.switches.showBadges = false;
        }
      } else {
        data.featuredBadges = [];
        options.switches.showBadges = false;
      }
    } else {
      data.featuredBadges = [];
    }

    return {
      data,
      options,
    };
  } catch {
    // Fail-closed on error with identical null response
    return null;
  }
}
