/**
 * What a share card shows, worked out in one pure module so the cards, the
 * dialog and the tests agree. Safe to import from client and server.
 */
import type { MediaType, Title } from "@/lib/types";
import {
  SCORE_LABEL,
  VERDICT_CONFIG,
  communityScore,
  listVerdictsInOrder,
  tierForScore,
  type VerdictLevel,
  type VerdictTier,
} from "@/lib/verdict-config";
import { cleanFormat } from "@/app/title/[slug]/hero-facts";

export type ShareCounts = Partial<Record<VerdictLevel, number>>;

export interface ShareReview {
  content: string;
  isSpoiler: boolean;
}

export interface ShareCardInput {
  title: Title;
  distribution: ShareCounts;
  /** The sharer's own verdict (1..6). */
  myVerdict?: number | null;
  /** The sharer's username, shown as "@name's verdict". */
  username?: string | null;
  /** The sharer's own review, quoted when it has no spoilers. */
  review?: ShareReview | null;
  /** Where the QR code and footer send people. */
  shareUrl?: string | null;
  /** Site URL from the environment; the footer shows its host. */
  siteUrl?: string | null;
}

export interface HotTake {
  mine: VerdictTier;
  members: VerdictTier;
}

export interface ShareCardModel {
  score: number | null;
  total: number;
  leans: VerdictTier | null;
  rows: { tier: VerdictTier; count: number; percent: number }[];
  mine: VerdictTier | null;
  username: string | null;
  hotTake: HotTake | null;
  quote: string | null;
  /** CSS colour the card glows in: my verdict, else members' tier, else brand. */
  accent: string;
  meta: string[];
  typeLabel: string;
  host: string | null;
  shareUrl: string | null;
}

export const TYPE_LABEL: Record<MediaType, string> = {
  anime: "Anime",
  manga: "Manga",
  manhwa: "Manhwa",
  novel: "Novel",
};

export const QUOTE_MAX = 140;
/** Tiers apart (by weight) before a verdict counts as a hot take. */
export const HOT_TAKE_GAP = 2;

function levelOf(v: number | null | undefined): VerdictTier | null {
  if (!v) return null;
  return VERDICT_CONFIG[v as VerdictLevel] ?? null;
}

/** Host for the footer: only a real site, never localhost or a dev URL. */
export function shareHost(siteUrl: string | null | undefined): string | null {
  if (!siteUrl) return null;
  try {
    const host = new URL(siteUrl).host;
    if (/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(host)) return null;
    return host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** Clean link to the title page, carrying who shared it (for the invite banner). */
export function titleShareUrl(
  origin: string,
  slug: string,
  from?: string | null
): string {
  const base = `${origin.replace(/\/+$/, "")}/title/${slug}`;
  return from ? `${base}?from=${encodeURIComponent(from.toLowerCase())}` : base;
}

/** One line from the sharer's review: no spoilers, cut at a word, max 140. */
export function makeQuote(
  review: ShareReview | null | undefined
): string | null {
  if (!review || review.isSpoiler) return null;
  const text = review.content.replace(/\s+/g, " ").trim();
  if (!text) return null;
  if (text.length <= QUOTE_MAX) return text;
  const cut = text.slice(0, QUOTE_MAX - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 60 ? cut.slice(0, space) : cut).replace(/[\s,.;:!?-]+$/, "")}…`;
}

/**
 * A hot take: my verdict sits at least two tiers from what everyone else
 * says. My own vote is taken out first, and it needs 3 other verdicts.
 */
export function findHotTake(
  distribution: ShareCounts,
  myVerdict: number | null | undefined
): HotTake | null {
  const mine = levelOf(myVerdict);
  if (!mine) return null;
  const others: ShareCounts = { ...distribution };
  const own = others[mine.level] ?? 0;
  if (own > 0) others[mine.level] = own - 1;
  const score = communityScore(others);
  if (score === null) return null;
  const members = tierForScore(score);
  return Math.abs(mine.weight - members.weight) >= HOT_TAKE_GAP
    ? { mine, members }
    : null;
}

export function buildShareCardModel(input: ShareCardInput): ShareCardModel {
  const { title, distribution } = input;
  const tiers = listVerdictsInOrder("best");
  const total = tiers.reduce((n, t) => n + (distribution[t.level] || 0), 0);
  const score = communityScore(distribution);
  const leans = score === null ? null : tierForScore(score);
  const mine = levelOf(input.myVerdict);
  const typeLabel = TYPE_LABEL[title.type];
  const meta = [typeLabel];
  if (title.year) meta.push(String(title.year));
  const format = cleanFormat(title.format);
  if (format && format !== typeLabel) meta.push(format);
  if (title.studiosOrAuthors?.[0]) meta.push(title.studiosOrAuthors[0]);
  return {
    score,
    total,
    leans,
    rows: tiers.map((tier) => {
      const count = distribution[tier.level] || 0;
      return {
        tier,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    }),
    mine,
    username: input.username || null,
    hotTake: findHotTake(distribution, input.myVerdict),
    quote: mine ? makeQuote(input.review) : null,
    accent: mine?.colorVar ?? leans?.colorVar ?? "var(--primary)",
    meta,
    typeLabel,
    host: shareHost(input.siteUrl),
    shareUrl: input.shareUrl || null,
  };
}

/** The text that goes with a shared link or image. */
export function buildShareText(
  model: ShareCardModel,
  titleName: string
): string {
  const parts: string[] = [];
  if (model.hotTake) {
    parts.push(
      `Hot take: I say ${model.hotTake.mine.label} on ${titleName}, members say ${model.hotTake.members.label}.`
    );
  } else if (model.mine) {
    parts.push(`My verdict on ${titleName}: ${model.mine.label}.`);
  } else {
    parts.push(`${titleName} on Kanon Light.`);
  }
  if (model.score !== null) {
    parts.push(`${SCORE_LABEL} ${model.score.toFixed(1)}/10.`);
  }
  parts.push("What's yours?");
  return parts.join(" ");
}
