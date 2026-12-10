import type { JikanAnimeItem, JikanMangaItem } from "../adapters/jikan";

export interface NormalizedPerson {
  malId: number;
  name: string;
  slug: string;
  role: string;
}

export interface NormalizedStudio {
  malId: number;
  name: string;
  slug: string;
}

export interface NormalizedGenre {
  malId: number;
  name: string;
  slug: string;
}

export interface NormalizedAltName {
  name: string;
  normalizedName: string;
  language?: string | null;
}

export interface NormalizedStreamingLink {
  platformName: string;
  url: string;
}

export interface NormalizedTitle {
  slug: string;
  type: "anime" | "manga" | "manhwa" | "novel";
  format?: string | null;
  title: string;
  titleEnglish: string | null;
  titleNative: string | null;
  normalizedTitle: string;
  year: number | null;
  season: string | null;
  status:
    "finished" | "ongoing" | "upcoming" | "hiatus" | "cancelled" | "unknown";
  episodes: number | null;
  chapters: number | null;
  volumes: number | null;
  durationMinutes: number | null;
  countryOfOrigin: string | null; // 'JP' | 'KR' | null
  ageRating: string | null;
  synopsis: string | null;
  synopsisSource: string;
  coverSourceUrl: string | null;
  trailerYoutubeId?: string | null;
  sourcePopularityRank: number | null;
  altNames: NormalizedAltName[];
  genres: NormalizedGenre[];
  studios: NormalizedStudio[];
  people: NormalizedPerson[];
  streamingLinks?: NormalizedStreamingLink[];
  /** Weekly airing slot (anime only). */
  broadcast?: NormalizedBroadcast | null;
}

export interface NormalizedBroadcast {
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  timeLocal: string | null; // "HH:MM"
  timezone: string;
}

const BROADCAST_DAYS: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

/**
 * Parses a Jikan broadcast object ({ day: "Saturdays", time: "01:00",
 * timezone: "Asia/Tokyo" }) into a weekly slot. Returns null for unknown or
 * irregular schedules.
 */
/**
 * The source reports 0 (or nothing) for entries it has not ranked yet, such
 * as brand-new announcements. Store those as unranked, not as rank 0, which
 * would sort ahead of the real #1.
 */
export function positiveRank(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

export function parseBroadcast(
  b?: {
    day?: string | null;
    time?: string | null;
    timezone?: string | null;
  } | null
): NormalizedBroadcast | null {
  if (!b?.day) return null;
  const key = b.day.trim().toLowerCase().replace(/s$/, "");
  const dayOfWeek = BROADCAST_DAYS[key];
  if (dayOfWeek === undefined) return null;
  const time = b.time?.trim() ?? "";
  const timeLocal = /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time) ? time : null;
  const tz = b.timezone?.trim() ?? "";
  const timezone =
    /^[A-Za-z_]+(\/[A-Za-z_+-]+)*$/.test(tz) && tz.length <= 60
      ? tz
      : "Asia/Tokyo";
  return { dayOfWeek, timeLocal, timezone };
}

export function extractYoutubeId(
  trailer?: {
    youtube_id?: string | null;
    url?: string | null;
    embed_url?: string | null;
  } | null
): string | null {
  if (!trailer) return null;
  if (trailer.youtube_id && trailer.youtube_id.trim()) {
    return trailer.youtube_id.trim();
  }
  if (trailer.embed_url) {
    const match = trailer.embed_url.match(/embed\/([a-zA-Z0-9_-]{11})/);
    if (match && match[1]) return match[1];
  }
  if (trailer.url) {
    const match = trailer.url.match(/(?:v=|\/)([a-zA-Z0-9_-]{11})/);
    if (match && match[1]) return match[1];
  }
  return null;
}

export type NormalizedTitleRecord = NormalizedTitle & {
  externalId: string;
};

/**
 * Normalizes text: lowercase, remove accents, strip punctuation, single whitespace.
 */
export function normalizeTitleString(str: string): string {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // remove diacritics
    .replace(/['’]/g, "") // remove apostrophes without adding spaces
    .toLowerCase()
    .replace(/[^\w\s]/g, " ") // replace other punctuation with spaces
    .replace(/\s+/g, " ") // collapse multiple spaces
    .trim();
}

export const normalizeText = normalizeTitleString;

/**
 * Creates clean URL-safe slug.
 */
export function generateSlug(str: string, suffix?: string | number): string {
  const baseSlug = str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);

  if (suffix) {
    return `${baseSlug}-${suffix}`;
  }
  return baseSlug || "untitled";
}

export const slugify = generateSlug;

/**
 * Checks for adult / explicit content (Hentai, Rx, Erotica).
 */
export function isAdultContent(item: JikanAnimeItem | JikanMangaItem): boolean {
  // Check rating string
  if ("rating" in item && typeof item.rating === "string") {
    const r = item.rating.toLowerCase();
    if (r.includes("rx") || r.includes("hentai") || r.includes("explicit")) {
      return true;
    }
  }

  // Check explicit_genres list
  if (
    "explicit_genres" in item &&
    item.explicit_genres &&
    item.explicit_genres.length > 0
  ) {
    return true;
  }

  // Check genres and themes for adult markers
  const allTags = [
    ...(item.genres || []),
    ...("themes" in item && item.themes ? item.themes : []),
    ...("demographics" in item && item.demographics ? item.demographics : []),
  ].map((g) => g.name.toLowerCase());

  if (
    allTags.some(
      (t) =>
        t === "hentai" ||
        t === "erotica" ||
        t === "ecchi - explicit" ||
        t === "doujinshi (18+)"
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Maps upstream status string to canonical schema enum.
 */
export function mapStatus(
  rawStatus?: string | null
): "finished" | "ongoing" | "upcoming" | "hiatus" | "cancelled" | "unknown" {
  if (!rawStatus) return "unknown";
  const s = rawStatus.toLowerCase().trim();

  if (s === "finished airing" || s === "finished") {
    return "finished";
  }
  if (s === "currently airing" || s === "publishing" || s === "releasing") {
    return "ongoing";
  }
  if (s === "not yet aired" || s === "not yet published" || s === "upcoming") {
    return "upcoming";
  }
  if (s === "on hiatus" || s === "hiatus") {
    return "hiatus";
  }
  if (s === "discontinued" || s === "cancelled") {
    return "cancelled";
  }

  return "unknown";
}

/**
 * Extracts release year.
 */
export function extractYear(
  item: JikanAnimeItem | JikanMangaItem
): number | null {
  if ("year" in item && typeof item.year === "number" && item.year > 1900) {
    return item.year;
  }

  if ("aired" in item && item.aired?.prop?.from?.year) {
    return item.aired.prop.from.year;
  }

  if ("published" in item && item.published?.prop?.from?.year) {
    return item.published.prop.from.year;
  }

  // Try parsing date string
  const dateStr =
    ("aired" in item
      ? item.aired?.from
      : "published" in item
        ? item.published?.from
        : "") || "";
  if (dateStr) {
    const match = dateStr.match(/\b(19\d\d|20\d\d)\b/);
    if (match) return parseInt(match[1], 10);
  }

  return null;
}

/**
 * Parses duration string into integer minutes.
 */
export function parseDurationMinutes(
  durationStr?: string | null
): number | null {
  if (!durationStr) return null;
  const s = durationStr.toLowerCase();

  let totalMinutes = 0;
  const hrMatch = s.match(/(\d+)\s*(?:hr|hour)/);
  if (hrMatch) {
    totalMinutes += parseInt(hrMatch[1], 10) * 60;
  }

  const minMatch = s.match(/(\d+)\s*min/);
  if (minMatch) {
    totalMinutes += parseInt(minMatch[1], 10);
  }

  return totalMinutes > 0 ? totalMinutes : null;
}

/**
 * Transforms raw Jikan anime or manga into canonical normalized schema shape.
 */
export function normalizeJikanItem(
  item: JikanAnimeItem | JikanMangaItem,
  endpointType: "anime" | "manga" | "manhwa" | "novel",
  source: string = "tenrai"
): NormalizedTitleRecord | null {
  if (isAdultContent(item)) {
    return null;
  }

  const rawType = item.type?.trim();
  const rawTypeLower = rawType?.toLowerCase();

  // Scope gating: skip Manhua, One-shot, Doujinshi with logged reason
  if (
    rawTypeLower === "manhua" ||
    rawTypeLower === "one-shot" ||
    rawTypeLower === "oneshot" ||
    rawTypeLower === "doujinshi"
  ) {
    console.log(
      `  \u23ED [Skipped non-target type] MAL #${item.mal_id} (${item.title}): "${rawType}" is out of catalog scope (anime, manga, manhwa, novel only).`
    );
    return null;
  }

  const externalId = String(item.mal_id);
  const format: string | null = rawType || null;
  let type: "anime" | "manga" | "manhwa" | "novel";
  let countryOfOrigin: string | null = null;

  if (endpointType === "anime") {
    type = "anime";
    countryOfOrigin = "JP";
  } else if (
    endpointType === "novel" ||
    rawTypeLower === "novel" ||
    rawTypeLower === "light novel" ||
    rawTypeLower === "lightnovel"
  ) {
    type = "novel";
    countryOfOrigin = null; // MAL does not provide country for novels; do not default to JP
  } else if (endpointType === "manhwa" || rawTypeLower === "manhwa") {
    type = "manhwa";
    countryOfOrigin = "KR";
  } else {
    type = "manga";
    countryOfOrigin = "JP";
  }

  const mainTitle = item.title.trim();
  const englishTitle = item.title_english?.trim() || null;
  const nativeTitle = item.title_japanese?.trim() || null;
  const normalizedTitle = normalizeTitleString(mainTitle);

  const year = extractYear(item);
  const baseSlug = generateSlug(englishTitle || mainTitle);
  const slug = baseSlug;

  // Alt names
  const altNames: NormalizedAltName[] = [];
  const addedNormalized = new Set<string>();
  addedNormalized.add(normalizeTitleString(mainTitle));
  if (englishTitle) addedNormalized.add(normalizeTitleString(englishTitle));
  if (nativeTitle) addedNormalized.add(normalizeTitleString(nativeTitle));

  if (item.titles && Array.isArray(item.titles)) {
    for (const t of item.titles) {
      const norm = normalizeTitleString(t.title);
      if (norm && !addedNormalized.has(norm)) {
        addedNormalized.add(norm);
        altNames.push({
          name: t.title.trim(),
          normalizedName: norm,
          language: t.type?.toLowerCase() || null,
        });
      }
    }
  }

  if (item.title_synonyms && Array.isArray(item.title_synonyms)) {
    for (const syn of item.title_synonyms) {
      const norm = normalizeTitleString(syn);
      if (norm && !addedNormalized.has(norm)) {
        addedNormalized.add(norm);
        altNames.push({
          name: syn.trim(),
          normalizedName: norm,
          language: "synonym",
        });
      }
    }
  }

  // Genres
  const genres: NormalizedGenre[] = [];
  const genreSet = new Set<number>();
  for (const g of item.genres || []) {
    if (!genreSet.has(g.mal_id)) {
      genreSet.add(g.mal_id);
      genres.push({
        malId: g.mal_id,
        name: g.name.trim(),
        slug: generateSlug(g.name),
      });
    }
  }

  // Studios
  const studios: NormalizedStudio[] = [];
  if ("studios" in item && Array.isArray(item.studios)) {
    for (const s of item.studios) {
      studios.push({
        malId: s.mal_id,
        name: s.name.trim(),
        slug: generateSlug(s.name),
      });
    }
  }

  // People (Authors / Directors)
  const people: NormalizedPerson[] = [];
  if ("authors" in item && Array.isArray(item.authors)) {
    for (const a of item.authors) {
      const authorRole =
        typeof a.role === "string" && a.role.trim().length > 0
          ? a.role.trim()
          : "author";
      people.push({
        malId: a.mal_id,
        name: a.name.trim(),
        slug: generateSlug(a.name),
        role: authorRole,
      });
    }
  }

  const coverSourceUrl =
    item.images?.webp?.large_image_url ||
    item.images?.jpg?.large_image_url ||
    item.images?.jpg?.image_url ||
    null;

  // Streaming links for anime
  const streamingLinks: NormalizedStreamingLink[] = [];
  if ("streaming" in item && Array.isArray(item.streaming)) {
    for (const s of item.streaming) {
      if (s.name && s.url) {
        streamingLinks.push({
          platformName: s.name.trim(),
          url: s.url.trim(),
        });
      }
    }
  }

  return {
    externalId,
    type,
    format,
    title: mainTitle,
    titleEnglish: englishTitle,
    titleNative: nativeTitle,
    normalizedTitle,
    slug,
    year,
    season: "season" in item ? (item.season ?? null) : null,
    status: mapStatus(item.status),
    episodes: "episodes" in item ? (item.episodes ?? null) : null,
    chapters: "chapters" in item ? (item.chapters ?? null) : null,
    volumes: "volumes" in item ? (item.volumes ?? null) : null,
    durationMinutes:
      "duration" in item ? parseDurationMinutes(item.duration) : null,
    countryOfOrigin,
    ageRating: "rating" in item ? (item.rating ?? null) : null,
    synopsis: item.synopsis?.trim() || null,
    synopsisSource: source,
    coverSourceUrl,
    trailerYoutubeId: "trailer" in item ? extractYoutubeId(item.trailer) : null,
    sourcePopularityRank:
      positiveRank(item.popularity) ?? positiveRank(item.rank),
    altNames,
    genres,
    studios,
    people,
    streamingLinks: streamingLinks.length > 0 ? streamingLinks : undefined,
    broadcast: "broadcast" in item ? parseBroadcast(item.broadcast) : null,
  };
}

export function normalizeAnime(
  item: JikanAnimeItem,
  source: string = "tenrai"
): NormalizedTitle | null {
  return normalizeJikanItem(item, "anime", source);
}

export function normalizeManga(
  item: JikanMangaItem,
  type: "manga" | "manhwa" = "manga",
  source: string = "tenrai"
): NormalizedTitle | null {
  return normalizeJikanItem(item, type, source);
}

export function normalizeNovel(
  item: JikanMangaItem,
  source: string = "tenrai"
): NormalizedTitle | null {
  return normalizeJikanItem(item, "novel", source);
}
export { type JikanAnimeItem, type JikanMangaItem };
