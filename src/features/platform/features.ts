/**
 * Platform v2 feature switches. One app_settings row (`platform_features`)
 * holds every switch. Pure module: safe to import from client and server.
 *
 * Every switch defaults OFF (standing rule), except `realCovers`, which the
 * owner asked to be on.
 */
import { z } from "zod";

export const PLATFORM_FEATURES = [
  {
    key: "realCovers",
    group: "Catalog",
    label: "Real cover posters",
    description:
      "Show catalog cover images. Off shows the generated typographic posters everywhere.",
    defaultOn: true,
  },
  {
    key: "studioPages",
    group: "Catalog",
    label: "Studio pages",
    description:
      "A page per studio or production house listing its titles, linked from title pages.",
    defaultOn: false,
  },
  {
    key: "onboarding",
    group: "Discovery",
    label: "Welcome taste quiz",
    description:
      "New members rate popular titles on /welcome and get a Taste Circle and recommendations straight away.",
    defaultOn: false,
  },
  {
    key: "forYou",
    group: "Discovery",
    label: "For You recommendations",
    description:
      "Recommendations from your Taste Circle matches and favourite genres. Plain database queries, no AI.",
    defaultOn: false,
  },
  {
    key: "charts",
    group: "Discovery",
    label: "Kanon Charts",
    description: "Weekly and all-time charts built from community verdicts.",
    defaultOn: false,
  },
  {
    key: "viewTrending",
    group: "Discovery",
    label: "Trending from site views",
    description:
      "Count title page views (once per browser per title per day, no personal data) and rank the home Trending shelf by the last 7 days. Off ranks by catalog popularity. Needs migration 0037.",
    defaultOn: false,
  },
  {
    key: "interestFire",
    group: "Discovery",
    label: "Interested fire button",
    description:
      "Members tap the fire on upcoming titles to show interest. The home Most interested row ranks upcoming titles by fires this week. Needs migration 0038.",
    defaultOn: false,
  },
  {
    key: "franchise",
    group: "Catalog",
    label: "Franchise lineage",
    description:
      "Show every season, movie and adaptation of a title in release order on its page (anime, manga, manhwa and novels). Needs migration 0039 and the import:relations step.",
    defaultOn: false,
  },
  {
    key: "unifiedSearch",
    group: "Discovery",
    label: "Search tabs",
    description:
      "The search dialog gets Titles, Collections and People tabs, and remembers recent searches in this browser only.",
    defaultOn: false,
  },
  {
    key: "titleSocial",
    group: "Discovery",
    label: "Title page extras",
    description:
      "How people you follow rated it, More like this, and In collections on title pages.",
    defaultOn: false,
  },
  {
    key: "homeV2",
    group: "Home and profile",
    label: "Personal home rows",
    description:
      "Continue watching, Fresh verdicts and Friends watching now on the home page.",
    defaultOn: false,
  },
  {
    key: "profileV2",
    group: "Home and profile",
    label: "Profile and library upgrades",
    description:
      "Verdict breakdown and Right now on profiles; poster view, sorting and progress bars in the library.",
    defaultOn: false,
  },
  {
    key: "collectionProgress",
    group: "Home and profile",
    label: "Collection progress",
    description:
      "Signed-in members see how much of a collection they have completed and can fade titles they finished.",
    defaultOn: false,
  },
  {
    key: "diary",
    group: "Home and profile",
    label: "Watch and read diary",
    description:
      "A Diary view in the library that groups your titles by the month you last updated them, with a Not reviewed yet filter.",
    defaultOn: false,
  },
  {
    key: "profileVerdicts",
    group: "Home and profile",
    label: "Verdicts tab on profiles",
    description:
      "A Verdicts tab on profiles listing every rated title, including ones without a written review.",
    defaultOn: false,
  },
  {
    key: "seasonHub",
    group: "Season",
    label: "Season hub and airing calendar",
    description: "This season's titles and a weekly airing calendar.",
    defaultOn: false,
  },
  {
    key: "checkins",
    group: "Season",
    label: "Episode check-ins and threads",
    description:
      "Mark episodes as watched and talk about each episode in a spoiler-safe thread.",
    defaultOn: false,
  },
  {
    key: "arena",
    group: "Kanongram",
    label: "Arena",
    description: "Versus polls: two titles or a text question, one vote each.",
    defaultOn: false,
  },
  {
    key: "vibe",
    group: "Kanongram",
    label: "Vibe",
    description:
      "A 'watching right now' status that expires on its own. Area is optional text only.",
    defaultOn: false,
  },
  {
    key: "clubs",
    group: "Kanongram",
    label: "Clubs",
    description: "Public fan clubs with rules, moderators, posts and replies.",
    defaultOn: false,
  },
  {
    key: "tierLists",
    group: "Create and share",
    label: "Tier lists",
    description: "Build, publish and share tier lists of titles.",
    defaultOn: false,
  },
  {
    key: "invites",
    group: "Create and share",
    label: "Taste invites",
    description:
      "'Compare your taste with me' links that open a comparison after signup.",
    defaultOn: false,
  },
  {
    key: "sharePreviews",
    group: "Create and share",
    label: "Title link previews",
    description:
      "Links to a title pasted in WhatsApp, Discord or X show a drawn card with its name, Kanon Score and verdict mix instead of the Kanon Light image.",
    defaultOn: false,
  },
  {
    key: "spoilerShield",
    group: "Safety and trust",
    label: "Spoiler shield",
    description:
      "Members can hide spoiler reviews and threads for titles they have not finished.",
    defaultOn: false,
  },
  {
    key: "trustedCritics",
    group: "Safety and trust",
    label: "Trusted critics",
    description:
      "An admin-granted Trusted critic label on profiles and reviews.",
    defaultOn: false,
  },
  {
    key: "appeals",
    group: "Safety and trust",
    label: "Suspension appeals",
    description: "Suspended members can send one appeal per suspension.",
    defaultOn: false,
  },
  {
    key: "newAccountLimits",
    group: "Safety and trust",
    label: "New-account limits",
    description:
      "Accounts younger than 24 hours get lower posting limits in clubs, Arena, episode threads and Vibe.",
    defaultOn: false,
  },
  {
    key: "wordFilter",
    group: "Safety and trust",
    label: "Word filter",
    description:
      "Block posts, replies and comments that contain words from the admin list.",
    defaultOn: false,
  },
  {
    key: "economy",
    group: "Economy",
    label: "EXP, Aura and Coins",
    description:
      "Levels from EXP, Aura from community appreciation, and Coins for cosmetic items. Never pay-to-win.",
    defaultOn: false,
  },
  {
    key: "pwa",
    group: "App",
    label: "Installable app",
    description:
      "Let phones install Kanon Light from the browser, with an offline page.",
    defaultOn: false,
  },
] as const;

export type PlatformFeatureKey = (typeof PLATFORM_FEATURES)[number]["key"];
export type PlatformFeatures = Record<PlatformFeatureKey, boolean>;

export const DEFAULT_PLATFORM_FEATURES: PlatformFeatures = Object.fromEntries(
  PLATFORM_FEATURES.map((f) => [f.key, f.defaultOn])
) as PlatformFeatures;

/** All switches off: what readers fall back to when the setting cannot be read. */
export const FAIL_CLOSED_PLATFORM_FEATURES: PlatformFeatures = {
  ...(Object.fromEntries(
    PLATFORM_FEATURES.map((f) => [f.key, false])
  ) as PlatformFeatures),
  // Covers are presentation only; keep the owner's choice when the DB is down.
  realCovers: true,
};

const shape = Object.fromEntries(
  PLATFORM_FEATURES.map((f) => [f.key, z.boolean().default(f.defaultOn)])
) as Record<PlatformFeatureKey, z.ZodDefault<z.ZodBoolean>>;

/** Unknown keys are dropped; missing keys take their defaults. */
export const platformFeaturesSchema = z.object(shape).strip();

export function normalizePlatformFeatures(raw: unknown): PlatformFeatures {
  const parsed = platformFeaturesSchema.safeParse(raw ?? {});
  return parsed.success
    ? (parsed.data as PlatformFeatures)
    : { ...DEFAULT_PLATFORM_FEATURES };
}

export function allPlatformFeatures(on: boolean): PlatformFeatures {
  return Object.fromEntries(
    PLATFORM_FEATURES.map((f) => [f.key, on])
  ) as PlatformFeatures;
}
