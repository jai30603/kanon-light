export type BadgeKey =
  | "first_verdict"
  | "first_review"
  | "reviewer"
  | "collection_starter"
  | "news_scout"
  | "news_contributor"
  | "founding_member";

export type BadgeIconName =
  | "Award"
  | "Medal"
  | "Trophy"
  | "Sparkles"
  | "Star"
  | "Crown"
  | "Flame"
  | "ShieldCheck";

export type BadgeCategory =
  "ratings" | "reviews" | "catalog" | "community" | "founding";

export interface BadgeDefinition {
  key: BadgeKey;
  name: string;
  description: string;
  icon: BadgeIconName;
  category: BadgeCategory;
  ruleVersion: number;
}

export const MIN_QUALIFYING_REVIEW_CHARS = 120;

export const BADGE_DEFINITIONS: Record<BadgeKey, BadgeDefinition> = {
  first_verdict: {
    key: "first_verdict",
    name: "First Verdict",
    description: "Rated your first title",
    icon: "Star",
    category: "ratings",
    ruleVersion: 1,
  },
  first_review: {
    key: "first_review",
    name: "First Review",
    description: "Published a review with 120+ characters",
    icon: "Award",
    category: "reviews",
    ruleVersion: 1,
  },
  reviewer: {
    key: "reviewer",
    name: "Reviewer",
    description: "Published 10 reviews with 120+ characters",
    icon: "Trophy",
    category: "reviews",
    ruleVersion: 1,
  },
  collection_starter: {
    key: "collection_starter",
    name: "Collection Starter",
    description: "Created a public collection with 5+ titles",
    icon: "Sparkles",
    category: "catalog",
    ruleVersion: 1,
  },
  news_scout: {
    key: "news_scout",
    name: "News Scout",
    description: "Had a user news submission approved",
    icon: "Flame",
    category: "community",
    ruleVersion: 1,
  },
  news_contributor: {
    key: "news_contributor",
    name: "News Contributor",
    description: "Had 5 user news submissions approved",
    icon: "Medal",
    category: "community",
    ruleVersion: 1,
  },
  founding_member: {
    key: "founding_member",
    name: "Founding Member",
    description: "Joined before the founding cutoff date",
    icon: "Crown",
    category: "founding",
    ruleVersion: 1,
  },
};

export const BADGE_KEYS: BadgeKey[] = Object.keys(
  BADGE_DEFINITIONS
) as BadgeKey[];
