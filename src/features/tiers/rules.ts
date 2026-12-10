/** Tier list rules shared by server and client. Pure module. */
import type { TierDef } from "@/db/schema/platform";

export const MAX_TIER_ITEMS = 100;
export const MAX_TIERS = 8;
export const MIN_TIERS = 2;

export const DEFAULT_TIERS: TierDef[] = [
  { key: "s", label: "S" },
  { key: "a", label: "A" },
  { key: "b", label: "B" },
  { key: "c", label: "C" },
  { key: "d", label: "D" },
];

/**
 * Row label fills, by tier position. Token classes only, and never the
 * six verdict colours (tiers are not verdicts).
 */
export const TIER_FILLS = [
  "bg-rose text-primary-foreground",
  "bg-amber text-primary-foreground",
  "bg-primary text-primary-foreground",
  "bg-cyan text-primary-foreground",
  "bg-info text-primary-foreground",
  "bg-purple text-primary-foreground",
  "bg-elevated text-text",
  "bg-surface-2 text-text",
] as const;

export function tierFill(index: number): string {
  return TIER_FILLS[Math.min(Math.max(index, 0), TIER_FILLS.length - 1)];
}

export interface TierItemInput {
  titleId: string;
  tierKey: string;
}

/**
 * Normalises items for saving: drops items whose tier no longer exists,
 * drops duplicate titles (first wins) and numbers positions per tier.
 */
export function normaliseTierItems(
  tiers: TierDef[],
  items: TierItemInput[]
): Array<TierItemInput & { position: number }> {
  const keys = new Set(tiers.map((t) => t.key));
  const seen = new Set<string>();
  const perTier = new Map<string, number>();
  const out: Array<TierItemInput & { position: number }> = [];
  for (const it of items) {
    if (!keys.has(it.tierKey) || seen.has(it.titleId)) continue;
    seen.add(it.titleId);
    const pos = perTier.get(it.tierKey) ?? 0;
    perTier.set(it.tierKey, pos + 1);
    out.push({ ...it, position: pos });
  }
  return out;
}

/** Makes a safe tier key from a label, unique among `taken`. */
export function tierKeyFor(label: string, taken: Set<string>): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 12) || "tier";
  let key = base;
  for (let i = 2; taken.has(key); i++) key = `${base}_${i}`.slice(0, 16);
  return key;
}
