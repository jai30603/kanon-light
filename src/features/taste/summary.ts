/**
 * Pure, deterministic shared-taste summary generator for Taste Circle.
 *
 * Rules:
 * - Pure function, zero database dependencies, zero app imports, zero AI.
 * - Input: shared titles with both verdicts and genres.
 * - "Both love" genres = genres of titles where BOTH verdicts are Solid (4), Peak (5), or GOAT (6),
 *   counted per genre; take the top 2 with at least 2 titles each.
 * - "Differ most" genre = highest mean disagreement (Math.abs(viewer - target)) with at least 2 shared titles.
 * - Output at most two short sentences, e.g. "You both love psychological and thriller." and "You differ most on romance."
 * - If genre data is missing or thresholds are not met, returns null.
 * - Never mentions title names or verdicts in the summary.
 */

export interface SharedTitleForSummary {
  viewerVerdict: number;
  targetVerdict: number;
  genres?: string[] | null;
}

export function generateSharedTasteSummary(
  titles: SharedTitleForSummary[]
): string | null {
  if (!titles || titles.length === 0) {
    return null;
  }

  // 1. Check if any genre data exists
  let totalGenreCount = 0;
  for (const t of titles) {
    if (t.genres && t.genres.length > 0) {
      totalGenreCount += t.genres.length;
    }
  }
  if (totalGenreCount === 0) {
    return null;
  }

  // 2. Compute "Both love" genres
  // Titles where BOTH viewer and target rated Solid (4) or higher
  const bothLoveCounts = new Map<string, number>();
  for (const t of titles) {
    if (t.viewerVerdict >= 4 && t.targetVerdict >= 4 && t.genres) {
      const seenInTitle = new Set<string>();
      for (const g of t.genres) {
        const clean = g.trim().toLowerCase();
        if (clean && !seenInTitle.has(clean)) {
          seenInTitle.add(clean);
          bothLoveCounts.set(clean, (bothLoveCounts.get(clean) || 0) + 1);
        }
      }
    }
  }

  // Filter genres with at least 2 titles
  const qualifyingBothLove: Array<{ genre: string; count: number }> = [];
  for (const [genre, count] of bothLoveCounts.entries()) {
    if (count >= 2) {
      qualifyingBothLove.push({ genre, count });
    }
  }

  // Sort: count descending, then alphabetical ascending for deterministic tie-breaking
  qualifyingBothLove.sort((a, b) => {
    if (b.count !== a.count) {
      return b.count - a.count;
    }
    return a.genre.localeCompare(b.genre);
  });

  let bothLoveSentence: string | null = null;
  const chosenLoveGenres = new Set<string>();
  if (qualifyingBothLove.length >= 2) {
    chosenLoveGenres.add(qualifyingBothLove[0].genre);
    chosenLoveGenres.add(qualifyingBothLove[1].genre);
    bothLoveSentence = `You both love ${qualifyingBothLove[0].genre} and ${qualifyingBothLove[1].genre}.`;
  } else if (qualifyingBothLove.length === 1) {
    chosenLoveGenres.add(qualifyingBothLove[0].genre);
    bothLoveSentence = `You both love ${qualifyingBothLove[0].genre}.`;
  }

  // 3. Compute "Differ most" genre
  // Highest mean disagreement (|viewer - target|) with at least 2 shared titles
  // Excludes genres already selected as "both love"
  const genreDiffStats = new Map<
    string,
    { totalDisagreement: number; titleCount: number }
  >();

  for (const t of titles) {
    if (t.genres) {
      const diff = Math.abs(t.viewerVerdict - t.targetVerdict);
      const seenInTitle = new Set<string>();
      for (const g of t.genres) {
        const clean = g.trim().toLowerCase();
        if (clean && !seenInTitle.has(clean)) {
          seenInTitle.add(clean);
          const current = genreDiffStats.get(clean) || {
            totalDisagreement: 0,
            titleCount: 0,
          };
          current.totalDisagreement += diff;
          current.titleCount += 1;
          genreDiffStats.set(clean, current);
        }
      }
    }
  }

  const qualifyingDiff: Array<{
    genre: string;
    meanDiff: number;
    titleCount: number;
  }> = [];

  for (const [genre, stats] of genreDiffStats.entries()) {
    if (
      !chosenLoveGenres.has(genre) &&
      stats.titleCount >= 2 &&
      stats.totalDisagreement > 0
    ) {
      const meanDiff = stats.totalDisagreement / stats.titleCount;
      qualifyingDiff.push({ genre, meanDiff, titleCount: stats.titleCount });
    }
  }

  // Sort: highest mean disagreement, then title count descending, then alphabetical ascending
  qualifyingDiff.sort((a, b) => {
    if (b.meanDiff !== a.meanDiff) {
      return b.meanDiff - a.meanDiff;
    }
    if (b.titleCount !== a.titleCount) {
      return b.titleCount - a.titleCount;
    }
    return a.genre.localeCompare(b.genre);
  });

  let differSentence: string | null = null;
  if (qualifyingDiff.length > 0) {
    differSentence = `You differ most on ${qualifyingDiff[0].genre}.`;
  }

  // 4. Combine sentences
  if (bothLoveSentence && differSentence) {
    return `${bothLoveSentence} ${differSentence}`;
  }
  if (bothLoveSentence) {
    return bothLoveSentence;
  }
  if (differSentence) {
    return differSentence;
  }

  return null;
}

/** "a" or "an" before a spoken percentage (0..100): "an 8%", "a 71%". */
export function percentArticle(n: number): "a" | "an" {
  return n === 8 || n === 11 || n === 18 || (n >= 80 && n <= 89) ? "an" : "a";
}

/**
 * Builds the canonical prefilled text for sharing a Taste Circle compare result to Kanongram.
 * Format: "I'm a {N}% taste match with @{username} ({shared} shared titles)."
 * ("an" before 8, 11, 18 and 80-89, which start with a vowel sound.)
 * plus the summary's first sentence if present.
 * NEVER includes title names or per-title verdicts.
 */
export function buildTasteShareText(params: {
  matchPercent: number;
  targetUsername: string;
  sharedCount: number;
  summary?: string | null;
}): string {
  const article = percentArticle(params.matchPercent);
  const titles = params.sharedCount === 1 ? "shared title" : "shared titles";
  const base = `I'm ${article} ${params.matchPercent}% taste match with @${params.targetUsername} (${params.sharedCount} ${titles}).`;

  if (!params.summary) {
    return base;
  }

  const dotIdx = params.summary.indexOf(".");
  const firstSentence =
    dotIdx !== -1
      ? params.summary.slice(0, dotIdx + 1).trim()
      : params.summary.trim();

  return firstSentence ? `${base} ${firstSentence}` : base;
}
