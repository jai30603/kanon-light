import type { BadgesConfig } from "@/lib/validation/settings";
import { BADGE_KEYS, type BadgeKey } from "./definitions";

export interface BadgeStats {
  profileCreatedAt: Date;
  isSuspended: boolean;
  firstRatingAt: Date | null;
  qualifyingReviewCount: number;
  review1At: Date | null;
  review10At: Date | null;
  approvedNewsCount: number;
  news1At: Date | null;
  news5At: Date | null;
  publicCollection5At: Date | null;
}

/**
 * Pure evaluator function for badges.
 * Takes user stats and app config, returns qualifying badges with their earnedAt dates.
 * Zero database access, 100% deterministic and pure.
 */
export function evaluateBadgeRules(
  stats: BadgeStats,
  config: BadgesConfig
): Array<{ key: BadgeKey; earnedAt: Date }> {
  if (!config.enabled || stats.isSuspended) {
    return [];
  }

  const disabledSet = new Set<string>(config.disabledKeys);
  const results: Array<{ key: BadgeKey; earnedAt: Date }> = [];

  for (const key of BADGE_KEYS) {
    if (disabledSet.has(key)) {
      continue;
    }

    switch (key) {
      case "first_verdict":
        if (stats.firstRatingAt) {
          results.push({ key, earnedAt: stats.firstRatingAt });
        }
        break;

      case "first_review":
        if (stats.review1At && stats.qualifyingReviewCount >= 1) {
          results.push({ key, earnedAt: stats.review1At });
        }
        break;

      case "reviewer":
        if (stats.review10At && stats.qualifyingReviewCount >= 10) {
          results.push({ key, earnedAt: stats.review10At });
        }
        break;

      case "collection_starter":
        if (stats.publicCollection5At) {
          results.push({ key, earnedAt: stats.publicCollection5At });
        }
        break;

      case "news_scout":
        if (stats.news1At && stats.approvedNewsCount >= 1) {
          results.push({ key, earnedAt: stats.news1At });
        }
        break;

      case "news_contributor":
        if (stats.news5At && stats.approvedNewsCount >= 5) {
          results.push({ key, earnedAt: stats.news5At });
        }
        break;

      case "founding_member":
        if (config.foundingCutoff !== null) {
          const cutoff = new Date(config.foundingCutoff);
          if (stats.profileCreatedAt.getTime() < cutoff.getTime()) {
            results.push({ key, earnedAt: stats.profileCreatedAt });
          }
        }
        break;
    }
  }

  return results;
}
