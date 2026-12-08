/**
 * Pure, deterministic rule-based Taste Title generator for Taste Cards.
 *
 * Rules are evaluated in priority order from top to bottom (first match wins).
 * All percentages are relative to the user's total rated titles.
 */

export interface GenreItem {
  name: string;
  slug: string;
  count: number;
}

export interface TasteTitleInput {
  totalRatings: number;
  verdictCounts: {
    1: number; // Skip
    2: number; // Not for Me
    3: number; // One Time
    4: number; // Solid
    5: number; // Masterpiece
    6: number; // Goated
  };
  topGenres: GenreItem[];
  distinctGenreCount: number;
}

export interface TasteTitleResult {
  key: string;
  title: string;
  sentence: string;
}

export const STORY_GENRE_SLUGS = new Set([
  "drama",
  "mystery",
  "romance",
  "suspense",
  "slice-of-life",
]);

interface TitleRuleDefinition {
  key: string;
  title: string;
  sentence: string | ((input: TasteTitleInput) => string);
  predicate: (input: TasteTitleInput) => boolean;
}

/**
 * Const table of title rules in exact priority order.
 */
export const TASTE_TITLE_RULES: readonly TitleRuleDefinition[] = [
  // 1. The Harsh Critic: Skip >= 40%
  {
    key: "harsh_critic",
    title: "The Harsh Critic",
    sentence: "Skips often and only rewards what earns it.",
    predicate: ({ totalRatings, verdictCounts }) =>
      totalRatings > 0 && verdictCounts[1] / totalRatings >= 0.4,
  },
  // 2. The Masterpiece Collector: (Masterpiece + Goated) >= 30%
  {
    key: "masterpiece_collector",
    title: "The Masterpiece Collector",
    sentence: "Finds a masterpiece more often than most.",
    predicate: ({ totalRatings, verdictCounts }) =>
      totalRatings > 0 &&
      (verdictCounts[5] + verdictCounts[6]) / totalRatings >= 0.3,
  },
  // 3. The Optimist: (Solid + Masterpiece + Goated) >= 70% AND Skip <= 10%
  {
    key: "optimist",
    title: "The Optimist",
    sentence: "Sees the good in nearly everything.",
    predicate: ({ totalRatings, verdictCounts }) => {
      if (totalRatings <= 0) return false;
      const positiveShare =
        (verdictCounts[4] + verdictCounts[5] + verdictCounts[6]) / totalRatings;
      const skipShare = verdictCounts[1] / totalRatings;
      return positiveShare >= 0.7 && skipShare <= 0.1;
    },
  },
  // 4. The Genre Devotee: top-genre share >= 40%
  {
    key: "genre_devotee",
    title: "The Genre Devotee",
    sentence: (input) => {
      const topGenre = input.topGenres[0]?.name || "their favorites";
      return `Always comes back to ${topGenre}.`;
    },
    predicate: ({ totalRatings, topGenres }) => {
      if (totalRatings <= 0 || !topGenres[0]) return false;
      return topGenres[0].count / totalRatings >= 0.4;
    },
  },
  // 5. The Story Seeker: at least 2 of the top-3 genres are story-driven
  {
    key: "story_seeker",
    title: "The Story Seeker",
    sentence: "Here for the story, every time.",
    predicate: ({ topGenres }) => {
      const top3 = topGenres.slice(0, 3);
      const storyCount = top3.filter((g) =>
        STORY_GENRE_SLUGS.has(g.slug.toLowerCase().trim())
      ).length;
      return storyCount >= 2;
    },
  },
  // 6. The Genre Hopper: >= 10 distinct genres AND top-genre share < 20%
  {
    key: "genre_hopper",
    title: "The Genre Hopper",
    sentence: "Samples everything, settles for nothing.",
    predicate: ({ totalRatings, topGenres, distinctGenreCount }) => {
      if (distinctGenreCount < 10 || totalRatings <= 0) return false;
      const topShare = topGenres[0] ? topGenres[0].count / totalRatings : 0;
      return topShare < 0.2;
    },
  },
  // 7. The Fair Judge: One Time >= 40%
  {
    key: "fair_judge",
    title: "The Fair Judge",
    sentence: "Weighs every story on its merits.",
    predicate: ({ totalRatings, verdictCounts }) =>
      totalRatings > 0 && verdictCounts[3] / totalRatings >= 0.4,
  },
  // 8. The Balanced Fan (fallback)
  {
    key: "balanced_fan",
    title: "The Balanced Fan",
    sentence: "A steady mix of hits and misses.",
    predicate: () => true,
  },
] as const;

export function getTasteTitle(input: TasteTitleInput): TasteTitleResult {
  for (const rule of TASTE_TITLE_RULES) {
    if (rule.predicate(input)) {
      const sentence =
        typeof rule.sentence === "function"
          ? rule.sentence(input)
          : rule.sentence;
      return {
        key: rule.key,
        title: rule.title,
        sentence,
      };
    }
  }

  // Fallback safe return
  return {
    key: "balanced_fan",
    title: "The Balanced Fan",
    sentence: "A steady mix of hits and misses.",
  };
}
