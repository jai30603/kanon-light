export type VerdictLevel = 1 | 2 | 3 | 4;

export interface VerdictOption {
  level: VerdictLevel;
  label: string;
  shortLabel: string;
  description: string;
  colorVar: string; // Token color variable reference or class
  bgClass: string;
  textClass: string;
  borderClass: string;
  badgeClass: string;
}

export const VERDICT_CONFIG: Record<VerdictLevel, VerdictOption> = {
  1: {
    level: 1,
    label: "Skip",
    shortLabel: "Skip",
    description:
      "Not worth your time. Major flaws outweigh redeeming qualities.",
    colorVar: "var(--verdict-skip)",
    bgClass: "bg-verdict-skip/15",
    textClass: "text-verdict-skip-text",
    borderClass: "border-verdict-skip/30",
    badgeClass:
      "bg-verdict-skip/15 text-verdict-skip-text border-verdict-skip/30",
  },
  2: {
    level: 2,
    label: "Decent",
    shortLabel: "Decent",
    description: "Solid, passable entertainment with moderate strengths.",
    colorVar: "var(--verdict-decent)",
    bgClass: "bg-verdict-decent/15",
    textClass: "text-verdict-decent-text",
    borderClass: "border-verdict-decent/30",
    badgeClass:
      "bg-verdict-decent/15 text-verdict-decent-text border-verdict-decent/30",
  },
  3: {
    level: 3,
    label: "Recommended",
    shortLabel: "Rec",
    description: "High quality, thoroughly enjoyable, easy recommendation.",
    colorVar: "var(--verdict-recommended)",
    bgClass: "bg-verdict-recommended/15",
    textClass: "text-verdict-recommended-text",
    borderClass: "border-verdict-recommended/30",
    badgeClass:
      "bg-verdict-recommended/15 text-verdict-recommended-text border-verdict-recommended/30",
  },
  4: {
    level: 4,
    label: "Masterpiece",
    shortLabel: "Peak",
    description: "Exceptional storytelling, artistry, and emotional impact.",
    colorVar: "var(--verdict-masterpiece)",
    bgClass: "bg-verdict-masterpiece/15",
    textClass: "text-verdict-masterpiece-text",
    borderClass: "border-verdict-masterpiece/30",
    badgeClass:
      "bg-verdict-masterpiece/15 text-verdict-masterpiece-text border-verdict-masterpiece/30",
  },
};

export const VERDICT_LEVELS: VerdictLevel[] = [1, 2, 3, 4];

export function getVerdict(
  level: number | null | undefined
): VerdictOption | undefined {
  if (!level || level < 1 || level > 4) return undefined;
  return VERDICT_CONFIG[level as VerdictLevel];
}
