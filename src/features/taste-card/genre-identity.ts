/**
 * Pure deterministic rule engine for "Genre Identity" cards.
 * Calculates genre distribution, headline sentence, strongest/toughest highlights,
 * and availability checks based on the viewer's own rating data.
 */

/**
 * Administrative or metadata tags excluded from genre stats and genre identity
 * (distinct-genre count, bars, sentence, and highlights).
 * "award-winning" is a MAL ingestion tag rather than an organic taste genre.
 */
export const EXCLUDED_GENRE_SLUGS = ["award-winning"] as const;

export interface GenreIdentityHighlight {
  name: string;
  slug: string;
  count: number;
  verdictAvg: number;
}

export interface GenreIdentityTopGenre {
  name: string;
  slug: string;
  count: number;
  highCount: number;
  verdictSum: number;
  share: number; // 0..1
  sharePercent: number; // 0..100
  verdictAvg: number | null;
}

export interface GenreIdentityResult {
  sentence: string;
  topGenres: GenreIdentityTopGenre[];
  strongest: GenreIdentityHighlight | null;
  toughest: GenreIdentityHighlight | null;
  distinctGenres: number;
  eligible: boolean;
  reasonIfNot: string | null;
}

export interface GenreIdentityInputStat {
  name: string;
  slug: string;
  count: number;
  highCount?: number;
  verdictSum?: number;
}

export interface GenreIdentityStatsInput {
  totalRatings: number;
  genres?: GenreIdentityInputStat[];
  allGenres?: GenreIdentityInputStat[];
  genreStats?: {
    allGenres?: GenreIdentityInputStat[];
    topGenres?: GenreIdentityInputStat[];
  };
  minRatings?: number;
}

/**
 * Derives the Genre Identity model from user genre statistics.
 *
 * Rules:
 * - Excludes EXCLUDED_GENRE_SLUGS (award-winning) everywhere.
 * - Titles with no genre are ignored.
 * - Verdict average uses the 1..6 smallint.
 * - Tie-breaks everywhere: higher count, then name A-Z.
 * - Headline sentence: "Mostly {A}, {B} and {C}." (top 3 by high-rated share).
 * - Top genres: up to 5 horizontal bars by rated title count.
 * - Strongest / Toughest: highest and lowest average verdict among genres with >= 3 rated titles;
 *   shown only if >= 2 such genres exist and they differ.
 * - Availability: eligible only when totalRatings >= minRatings AND >= 3 genres with >= 2 rated titles each.
 */
export function getGenreIdentity(
  stats: GenreIdentityStatsInput
): GenreIdentityResult {
  const rawList =
    stats.allGenres ??
    stats.genres ??
    stats.genreStats?.allGenres ??
    stats.genreStats?.topGenres ??
    [];
  const totalRatings = Number(stats.totalRatings) || 0;
  const minRatings =
    typeof stats.minRatings === "number" ? stats.minRatings : 10;

  const excludedSet = new Set(
    (EXCLUDED_GENRE_SLUGS as readonly string[]).map((s) =>
      s.toLowerCase().trim()
    )
  );

  interface ValidGenreStat {
    name: string;
    slug: string;
    count: number;
    highCount: number;
    verdictSum: number;
  }

  const validGenres: ValidGenreStat[] = [];
  const seenSlugs = new Set<string>();

  for (const g of rawList) {
    if (!g || typeof g.name !== "string" || !g.slug) continue;
    const slug = g.slug.toLowerCase().trim();
    if (excludedSet.has(slug)) continue;
    if (g.count <= 0) continue;
    if (seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);

    validGenres.push({
      name: g.name.trim(),
      slug,
      count: Number(g.count) || 0,
      highCount: Number(g.highCount) || 0,
      verdictSum: Number(g.verdictSum) || 0,
    });
  }

  const distinctGenres = validGenres.length;
  const qualifyingGenresMin2 = validGenres.filter((g) => g.count >= 2);

  let eligible = true;
  let reasonIfNot: string | null = null;

  if (totalRatings < minRatings) {
    eligible = false;
    reasonIfNot = `Rate at least ${minRatings} titles to unlock Genre Identity.`;
  } else if (qualifyingGenresMin2.length < 3) {
    eligible = false;
    reasonIfNot = "Need at least 3 genres with 2 or more rated titles each.";
  }

  // 1. Headline Sentence (top 3 by high-rated share: highCount DESC, count DESC, name ASC)
  const rankedForSentence = [...validGenres].sort((a, b) => {
    if (b.highCount !== a.highCount) return b.highCount - a.highCount;
    if (b.count !== a.count) return b.count - a.count;
    return a.name.localeCompare(b.name);
  });

  let sentence = "";
  if (rankedForSentence.length === 0) {
    sentence = "Explore titles to discover your genre identity.";
  } else if (rankedForSentence.length === 1) {
    sentence = `Mostly ${rankedForSentence[0].name}.`;
  } else if (rankedForSentence.length === 2) {
    sentence = `Mostly ${rankedForSentence[0].name} and ${rankedForSentence[1].name}.`;
  } else {
    sentence = `Mostly ${rankedForSentence[0].name}, ${rankedForSentence[1].name} and ${rankedForSentence[2].name}.`;
  }

  // 2. Top genres (up to 5 horizontal bars: count DESC, highCount DESC, name ASC)
  const rankedForBars = [...validGenres].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (b.highCount !== a.highCount) return b.highCount - a.highCount;
    return a.name.localeCompare(b.name);
  });

  const topGenres: GenreIdentityTopGenre[] = rankedForBars
    .slice(0, 5)
    .map((g) => {
      const share = totalRatings > 0 ? g.count / totalRatings : 0;
      const sharePercent =
        totalRatings > 0 ? Math.round((g.count / totalRatings) * 100) : 0;
      const verdictAvg =
        g.count > 0 ? Number((g.verdictSum / g.count).toFixed(1)) : null;

      return {
        name: g.name,
        slug: g.slug,
        count: g.count,
        highCount: g.highCount,
        verdictSum: g.verdictSum,
        share,
        sharePercent,
        verdictAvg,
      };
    });

  // 3. Strongest & Toughest (requires >= 3 rated titles, at least 2 such genres, and differing)
  const min3RatingsGenres = validGenres
    .filter((g) => g.count >= 3)
    .map((g) => ({
      name: g.name,
      slug: g.slug,
      count: g.count,
      avg: g.count > 0 ? g.verdictSum / g.count : 0,
    }));

  let strongest: GenreIdentityHighlight | null = null;
  let toughest: GenreIdentityHighlight | null = null;

  if (min3RatingsGenres.length >= 2) {
    const sortedStrongest = [...min3RatingsGenres].sort((a, b) => {
      if (b.avg !== a.avg) return b.avg - a.avg;
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name);
    });

    const sortedToughest = [...min3RatingsGenres].sort((a, b) => {
      if (a.avg !== b.avg) return a.avg - b.avg;
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name);
    });

    const candidateStrongest = sortedStrongest[0];
    const candidateToughest = sortedToughest[0];

    if (candidateStrongest.slug !== candidateToughest.slug) {
      strongest = {
        name: candidateStrongest.name,
        slug: candidateStrongest.slug,
        count: candidateStrongest.count,
        verdictAvg: Number(candidateStrongest.avg.toFixed(1)),
      };
      toughest = {
        name: candidateToughest.name,
        slug: candidateToughest.slug,
        count: candidateToughest.count,
        verdictAvg: Number(candidateToughest.avg.toFixed(1)),
      };
    }
  }

  return {
    sentence,
    topGenres,
    strongest,
    toughest,
    distinctGenres,
    eligible,
    reasonIfNot,
  };
}
