/**
 * Kanon Light economy: the rules, in one pure module.
 *
 * Three separate units, each answering one question:
 * - EXP   "How much have you taken part?"  Earned by doing things. Gives a
 *          level. Never spent, never bought.
 * - Aura  "How much do others value what you share?" +1 when someone likes
 *          your review, post or collection; each person counts once a day.
 * - Coins "Something to spend." Earned only by taking part, spent only on
 *          cosmetics (avatar frames, profile banners). No real money, no
 *          pay-to-win, no streaks, nothing that changes ratings or ranking.
 *
 * Every award is a ledger row deduplicated by (user, currency, reason,
 * ref_key), so the same event can never pay twice, and daily caps stop
 * farming. Suspended members earn nothing.
 */

export type Currency = "exp" | "coins" | "aura";

export type EarnReason =
  | "daily_visit"
  | "rate_title"
  | "review"
  | "episode_checkin"
  | "collection_public"
  | "arena_poll"
  | "arena_vote"
  | "club_post"
  | "tier_list"
  | "badge_earned"
  | "aura_received";

export interface EarnRule {
  exp: number;
  coins: number;
  aura: number;
  /** Max awards per UTC day for this reason; null = no daily cap. */
  dailyCap: number | null;
  label: string;
}

export const EARN_RULES: Record<EarnReason, EarnRule> = {
  daily_visit: { exp: 2, coins: 5, aura: 0, dailyCap: 1, label: "Daily visit" },
  rate_title: {
    exp: 2,
    coins: 1,
    aura: 0,
    dailyCap: 30,
    label: "Rate a title",
  },
  review: {
    exp: 20,
    coins: 10,
    aura: 0,
    dailyCap: 3,
    label: "Write a review (120+ characters)",
  },
  episode_checkin: {
    exp: 1,
    coins: 0,
    aura: 0,
    dailyCap: 20,
    label: "Episode check-in",
  },
  collection_public: {
    exp: 15,
    coins: 5,
    aura: 0,
    dailyCap: 2,
    label: "Public collection with 5+ titles",
  },
  arena_poll: {
    exp: 5,
    coins: 0,
    aura: 0,
    dailyCap: 2,
    label: "Start an Arena poll",
  },
  arena_vote: {
    exp: 1,
    coins: 0,
    aura: 0,
    dailyCap: 10,
    label: "Vote in the Arena",
  },
  club_post: {
    exp: 2,
    coins: 0,
    aura: 0,
    dailyCap: 10,
    label: "Post in a club",
  },
  tier_list: {
    exp: 10,
    coins: 3,
    aura: 0,
    dailyCap: 2,
    label: "Publish a tier list",
  },
  badge_earned: {
    exp: 0,
    coins: 50,
    aura: 0,
    dailyCap: null,
    label: "Earn a badge",
  },
  aura_received: {
    exp: 0,
    coins: 0,
    aura: 1,
    dailyCap: 50,
    label: "Someone likes what you shared",
  },
};

/** Currency whose rows count toward the daily cap (first non-zero). */
export function capCurrency(rule: EarnRule): Currency {
  if (rule.exp !== 0) return "exp";
  if (rule.coins !== 0) return "coins";
  return "aura";
}

/** Level from EXP: level n starts at 25·(n-1)² EXP. 0 EXP = level 1. */
export function levelFromExp(exp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, exp) / 25)) + 1;
}

export function expForLevel(level: number): number {
  return 25 * (Math.max(1, level) - 1) ** 2;
}

export function levelProgress(exp: number): {
  level: number;
  current: number;
  next: number;
  fraction: number;
} {
  const level = levelFromExp(exp);
  const current = expForLevel(level);
  const next = expForLevel(level + 1);
  return { level, current, next, fraction: (exp - current) / (next - current) };
}

export type ShopKind = "frame" | "banner";

export interface ShopItem {
  key: string;
  kind: ShopKind;
  name: string;
  description: string;
  price: number;
  /** Token-only classes applied to the avatar ring or profile banner. */
  className: string;
}

export const SHOP_ITEMS: readonly ShopItem[] = [
  {
    key: "frame_aurora",
    kind: "frame",
    name: "Aurora ring",
    description: "A soft ring in your palette's gradient.",
    price: 60,
    className: "ring-2 ring-offset-2 ring-offset-background ring-primary",
  },
  {
    key: "frame_violet",
    kind: "frame",
    name: "Violet ring",
    description: "A violet halo around your avatar.",
    price: 90,
    className: "ring-2 ring-offset-2 ring-offset-background ring-violet",
  },
  {
    key: "frame_glow",
    kind: "frame",
    name: "Glow ring",
    description: "Your palette's accent with a gentle glow.",
    price: 150,
    className:
      "ring-2 ring-offset-2 ring-offset-background ring-primary glow-primary",
  },
  {
    key: "banner_mesh",
    kind: "banner",
    name: "Aurora mesh",
    description: "A drifting gradient behind your profile header.",
    price: 120,
    className: "bg-gradient-brand opacity-25",
  },
  {
    key: "banner_violet",
    kind: "banner",
    name: "Nebula wash",
    description: "A violet wash behind your profile header.",
    price: 120,
    className: "bg-violet opacity-20",
  },
  {
    key: "banner_info",
    kind: "banner",
    name: "Night sky",
    description: "A cool blue wash behind your profile header.",
    price: 200,
    className: "bg-info opacity-20",
  },
] as const;

export function getShopItem(key: string | null | undefined): ShopItem | null {
  if (!key) return null;
  return SHOP_ITEMS.find((i) => i.key === key) ?? null;
}

/** UTC day key, e.g. "2026-12-09", for once-a-day ref keys. */
export function dayKey(at: Date): string {
  return at.toISOString().slice(0, 10);
}
