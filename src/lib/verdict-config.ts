import type { LucideIcon } from "lucide-react";
import { Crown, Gem, BadgeCheck, Eye, ThumbsDown, X } from "lucide-react";

export type VerdictLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type VerdictKey = "goat" | "peak" | "solid" | "decent" | "pass" | "skip";

export type LegacyVerdictKey =
  "masterpiece" | "recommended" | "decent" | "skip";

export interface VerdictTier {
  level: VerdictLevel;
  key: VerdictKey;
  label: string;
  shortLabel: string;
  order: number; // 1 (best: GOAT) .. 6 (worst: Skip)
  weight: number; // 5 (GOAT) .. 0 (Skip)
  icon: LucideIcon;
  token: string; // CSS custom property name
  colorVar: string; // var(--verdict-*)
  hex: string; // Theme-independent export hex
  description: string; // Short accessible description
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
  badgeClass: string;
  /** VerdictBadge chip: tinted fill, tinted border, theme-safe text. */
  chipClass: string;
}

/**
 * Single source of truth for the six verdict tiers, ordered best to worst.
 * DB storage uses smallint 1..6 (1: skip, 2: pass, 3: decent, 4: solid, 5: peak, 6: goat)
 * so weight = level - 1 (0..5) and numeric ordering matches quality.
 */
export const VERDICT_TIERS: readonly VerdictTier[] = [
  {
    level: 6,
    key: "goat",
    label: "GOAT",
    shortLabel: "GOAT",
    order: 1,
    weight: 5,
    icon: Crown,
    token: "--verdict-goat",
    colorVar: "var(--verdict-goat)",
    hex: "#3DDC84",
    description: "All-time personal favorite. Essential, unforgettable.",
    bgClass: "bg-verdict-goat/15",
    textClass: "text-verdict-goat-text",
    borderClass: "border-verdict-goat/40",
    dotClass: "bg-verdict-goat",
    badgeClass:
      "bg-verdict-goat/15 text-verdict-goat-text border-verdict-goat/40",
    chipClass:
      "bg-verdict-goat-chip-bg border-verdict-goat-chip-border text-verdict-goat-text",
  },
  {
    level: 5,
    key: "peak",
    label: "Peak",
    shortLabel: "Peak",
    order: 2,
    weight: 4,
    icon: Gem,
    token: "--verdict-peak",
    colorVar: "var(--verdict-peak)",
    hex: "#B57BFF",
    description: "Exceptional storytelling, artistry, and emotional impact.",
    bgClass: "bg-verdict-peak/15",
    textClass: "text-verdict-peak-text",
    borderClass: "border-verdict-peak/40",
    dotClass: "bg-verdict-peak",
    badgeClass:
      "bg-verdict-peak/15 text-verdict-peak-text border-verdict-peak/40",
    chipClass:
      "bg-verdict-peak-chip-bg border-verdict-peak-chip-border text-verdict-peak-text",
  },
  {
    level: 4,
    key: "solid",
    label: "Solid",
    shortLabel: "Solid",
    order: 3,
    weight: 3,
    icon: BadgeCheck,
    token: "--verdict-solid",
    colorVar: "var(--verdict-solid)",
    hex: "#4C9BFF",
    description: "High quality, thoroughly enjoyable, easy recommendation.",
    bgClass: "bg-verdict-solid/15",
    textClass: "text-verdict-solid-text",
    borderClass: "border-verdict-solid/40",
    dotClass: "bg-verdict-solid",
    badgeClass:
      "bg-verdict-solid/15 text-verdict-solid-text border-verdict-solid/40",
    chipClass:
      "bg-verdict-solid-chip-bg border-verdict-solid-chip-border text-verdict-solid-text",
  },
  {
    level: 3,
    key: "decent",
    label: "Decent",
    shortLabel: "Decent",
    order: 4,
    weight: 2,
    icon: Eye,
    token: "--verdict-decent",
    colorVar: "var(--verdict-decent)",
    hex: "#F2CC3D",
    description: "Worth watching or reading once, with moderate strengths.",
    bgClass: "bg-verdict-decent/15",
    textClass: "text-verdict-decent-text",
    borderClass: "border-verdict-decent/35",
    dotClass: "bg-verdict-decent",
    badgeClass:
      "bg-verdict-decent/15 text-verdict-decent-text border-verdict-decent/35",
    chipClass:
      "bg-verdict-decent-chip-bg border-verdict-decent-chip-border text-verdict-decent-text",
  },
  {
    level: 2,
    key: "pass",
    label: "Pass",
    shortLabel: "Pass",
    order: 5,
    weight: 1,
    icon: ThumbsDown,
    token: "--verdict-pass",
    colorVar: "var(--verdict-pass)",
    hex: "#FF8A3D",
    description: "Recognizable craft, but the tone or style did not click.",
    bgClass: "bg-verdict-pass/15",
    textClass: "text-verdict-pass-text",
    borderClass: "border-verdict-pass/40",
    dotClass: "bg-verdict-pass",
    badgeClass:
      "bg-verdict-pass/15 text-verdict-pass-text border-verdict-pass/40",
    chipClass:
      "bg-verdict-pass-chip-bg border-verdict-pass-chip-border text-verdict-pass-text",
  },
  {
    level: 1,
    key: "skip",
    label: "Skip",
    shortLabel: "Skip",
    order: 6,
    weight: 0,
    icon: X,
    token: "--verdict-skip",
    colorVar: "var(--verdict-skip)",
    hex: "#FF5A65",
    description:
      "Not worth your time. Major flaws outweigh redeeming qualities.",
    bgClass: "bg-verdict-skip/15",
    textClass: "text-verdict-skip-text",
    borderClass: "border-verdict-skip/40",
    dotClass: "bg-verdict-skip",
    badgeClass:
      "bg-verdict-skip/15 text-verdict-skip-text border-verdict-skip/40",
    chipClass:
      "bg-verdict-skip-chip-bg border-verdict-skip-chip-border text-verdict-skip-text",
  },
] as const;

export type VerdictOption = VerdictTier;

export const VERDICT_CONFIG: Record<VerdictLevel, VerdictTier> = {
  6: VERDICT_TIERS[0],
  5: VERDICT_TIERS[1],
  4: VERDICT_TIERS[2],
  3: VERDICT_TIERS[3],
  2: VERDICT_TIERS[4],
  1: VERDICT_TIERS[5],
};

const BY_KEY: Record<VerdictKey, VerdictTier> = {
  goat: VERDICT_TIERS[0],
  peak: VERDICT_TIERS[1],
  solid: VERDICT_TIERS[2],
  decent: VERDICT_TIERS[3],
  pass: VERDICT_TIERS[4],
  skip: VERDICT_TIERS[5],
};

const LEGACY_KEY_MAP: Record<LegacyVerdictKey, VerdictKey> = {
  masterpiece: "peak",
  recommended: "solid",
  decent: "decent",
  skip: "skip",
};

const LEGACY_LEVEL_MAP: Record<1 | 2 | 3 | 4, VerdictLevel> = {
  4: 5, // masterpiece -> peak
  3: 4, // recommended -> solid
  2: 3, // decent -> decent
  1: 1, // skip -> skip
};

/** Worst-to-best numeric levels [1..6]. */
export const VERDICT_LEVELS: VerdictLevel[] = [1, 2, 3, 4, 5, 6];

/** Best-to-worst numeric levels [6..1]. */
export const VERDICT_LEVELS_BEST_FIRST: VerdictLevel[] = [6, 5, 4, 3, 2, 1];

export function listVerdictsInOrder(
  order: "best" | "worst" = "best"
): VerdictTier[] {
  return order === "worst" ? [...VERDICT_TIERS].reverse() : [...VERDICT_TIERS];
}

export function isValidVerdictKey(key: unknown): key is VerdictKey {
  return (
    typeof key === "string" && Object.prototype.hasOwnProperty.call(BY_KEY, key)
  );
}

export function getVerdictByKey(
  key: string | null | undefined
): VerdictTier | undefined {
  if (!isValidVerdictKey(key)) return undefined;
  return BY_KEY[key];
}

export function mapLegacyVerdictKey(
  key: string | null | undefined
): VerdictKey | undefined {
  if (!key) return undefined;
  if (isValidVerdictKey(key)) return key;
  if (Object.prototype.hasOwnProperty.call(LEGACY_KEY_MAP, key)) {
    return LEGACY_KEY_MAP[key as LegacyVerdictKey];
  }
  return undefined;
}

export function mapLegacyVerdictLevel(
  level: number | null | undefined
): VerdictLevel | undefined {
  if (!level) return undefined;
  return LEGACY_LEVEL_MAP[level as 1 | 2 | 3 | 4];
}

export function getVerdict(level: number | null | undefined): VerdictTier {
  if (!level || level < 1 || level > 6) {
    return VERDICT_CONFIG[3];
  }
  return VERDICT_CONFIG[level as VerdictLevel] ?? VERDICT_CONFIG[3];
}

/**
 * Computes a 0..10 community score using monotonic tier weights (Skip=0 .. GOAT=5).
 */
export function calculateVerdictScore(
  counts: Partial<Record<VerdictLevel, number>>
): number {
  let total = 0;
  let weightedSum = 0;
  for (const tier of VERDICT_TIERS) {
    const c = counts[tier.level] ?? 0;
    total += c;
    weightedSum += c * tier.weight;
  }
  if (total <= 0) return 0;
  const maxWeight = VERDICT_TIERS[0].weight; // 5
  return Math.max(0, Math.min(10, (weightedSum / (total * maxWeight)) * 10));
}

/** Fewer ratings than this and a title shows no community score. */
export const MIN_SCORE_RATINGS = 3;

/**
 * Community score on the 0-10 scale, or null when too few members rated
 * the title. Never invent a score for unrated titles.
 */
export function communityScore(
  counts: Partial<Record<VerdictLevel, number>>
): number | null {
  const total = VERDICT_TIERS.reduce((n, t) => n + (counts[t.level] ?? 0), 0);
  if (total < MIN_SCORE_RATINGS) return null;
  return Math.round(calculateVerdictScore(counts) * 10) / 10;
}

/**
 * Name of the 0-10 community score, the way IMDb has its star rating.
 * The owner chose "Kanon Score". Change it here only.
 */
export const SCORE_NAME = "Kanon";

/** Full label shown next to the number: "Kanon Score". */
export const SCORE_LABEL = `${SCORE_NAME} Score`;

/**
 * The verdict tier a community score sits in: the score is the average tier
 * weight (0 Skip .. 5 GOAT) times 2, so halving and rounding gives the tier.
 */
export function tierForScore(score: number): VerdictTier {
  const weight = Math.max(0, Math.min(5, Math.round(score / 2)));
  return VERDICT_TIERS.find((t) => t.weight === weight) ?? VERDICT_TIERS[5];
}
