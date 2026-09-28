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
    colorVar: "var(--danger)",
    bgClass: "bg-danger/15",
    textClass: "text-danger",
    borderClass: "border-danger/30",
    badgeClass: "bg-danger/15 text-danger border-danger/30",
  },
  2: {
    level: 2,
    label: "Decent",
    shortLabel: "Decent",
    description: "Solid, passable entertainment with moderate strengths.",
    colorVar: "var(--amber)",
    bgClass: "bg-amber/15",
    textClass: "text-amber",
    borderClass: "border-amber/30",
    badgeClass: "bg-amber/15 text-amber border-amber/30",
  },
  3: {
    level: 3,
    label: "Recommended",
    shortLabel: "Rec",
    description: "High quality, thoroughly enjoyable, easy recommendation.",
    colorVar: "var(--cyan)",
    bgClass: "bg-cyan/15",
    textClass: "text-cyan",
    borderClass: "border-cyan/30",
    badgeClass: "bg-cyan/15 text-cyan border-cyan/30",
  },
  4: {
    level: 4,
    label: "Masterpiece",
    shortLabel: "Peak",
    description: "Exceptional storytelling, artistry, and emotional impact.",
    colorVar: "var(--primary)",
    bgClass: "bg-primary/15",
    textClass: "text-primary",
    borderClass: "border-primary/30",
    badgeClass: "bg-primary/15 text-primary border-primary/30",
  },
};

export const VERDICT_LEVELS: VerdictLevel[] = [1, 2, 3, 4];

export function getVerdict(
  level: number | null | undefined
): VerdictOption | undefined {
  if (!level || level < 1 || level > 4) return undefined;
  return VERDICT_CONFIG[level as VerdictLevel];
}
