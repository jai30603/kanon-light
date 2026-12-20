/**
 * Pure helpers for the season page: the airing week, the spotlight and the
 * show filters. Shared by server and client.
 */
import type { ScheduleItem, SeasonTitle } from "./queries";
import { nextAiring } from "./schedule";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Roughly one episode: how long a show counts as airing now. */
const ON_AIR_MINUTES = 25;

export interface WeekEntry {
  item: ScheduleItem;
  at: Date;
}

export interface WeekDay {
  key: string;
  date: Date;
  entries: WeekEntry[];
}

/**
 * Today and the next six days by the viewer's local clock. Shows that already
 * aired today stay under today instead of moving to next week.
 */
export function groupWeek(items: ScheduleItem[], now: Date): WeekDay[] {
  const days: WeekDay[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    days.push({ key: d.toDateString(), date: d, entries: [] });
  }
  const start = days[0].date;
  for (const item of items) {
    const at = nextAiring(item.slot, start);
    days.find((d) => d.key === at.toDateString())?.entries.push({ item, at });
  }
  for (const d of days)
    d.entries.sort(
      (a, b) => a.at.getTime() - b.at.getTime() || byPopularity(a.item, b.item)
    );
  return days;
}

const rankOf = (r: number | null) => r ?? Number.MAX_SAFE_INTEGER;

export function byPopularity(
  a: { popularity: number | null },
  b: { popularity: number | null }
): number {
  return rankOf(a.popularity) - rankOf(b.popularity);
}

/** The `limit` most popular entries of a day, still in time order. */
export function topEntries(entries: WeekEntry[], limit: number): WeekEntry[] {
  if (entries.length <= limit) return entries;
  const keep = new Set(
    [...entries].sort((a, b) => byPopularity(a.item, b.item)).slice(0, limit)
  );
  return entries.filter((e) => keep.has(e));
}

/** The most popular show with a known time in the next 24 hours. */
export function pickSpotlight(
  items: ScheduleItem[],
  now: Date
): WeekEntry | null {
  const soon = items
    .filter((i) => i.slot.timeLocal !== null)
    .map((item) => ({ item, at: nextAiring(item.slot, now) }))
    .filter((e) => e.at.getTime() - now.getTime() <= DAY);
  return soon.sort((a, b) => byPopularity(a.item, b.item))[0] ?? null;
}

/** "2 h 14 min", "14 min" or "less than a minute". */
export function formatWait(ms: number): string {
  const minutes = Math.floor(ms / MINUTE);
  if (minutes < 1) return "less than a minute";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export type AiringState = "aired" | "now" | "soon" | "later";

export function airingState(at: Date, now: Date): AiringState {
  const diff = at.getTime() - now.getTime();
  if (diff > DAY / 2) return "later";
  if (diff > 0) return "soon";
  return diff > -ON_AIR_MINUTES * MINUTE ? "now" : "aired";
}

export type FormatKey = "all" | "tv" | "movie" | "web" | "special";
export type SortKey = "popular" | "score" | "name";

export const FORMAT_LABELS: Record<FormatKey, string> = {
  all: "All",
  tv: "TV",
  movie: "Movies",
  web: "Web series",
  special: "Specials",
};

export function formatKeyOf(
  format: string | null
): Exclude<FormatKey, "all"> | null {
  const f = format?.trim().toLowerCase() ?? "";
  if (f === "tv") return "tv";
  if (f === "movie") return "movie";
  if (f === "ona") return "web";
  if (f === "ova" || f.includes("special")) return "special";
  return null;
}

export interface ShowFilters {
  query: string;
  format: FormatKey;
  genre: string;
  sort: SortKey;
}

/** Season titles after search, format and genre, in the chosen order. */
export function filterShows(
  shows: SeasonTitle[],
  f: ShowFilters
): SeasonTitle[] {
  const q = f.query.trim().toLowerCase();
  const found = shows.filter(
    (s) =>
      (!q || s.title.title.toLowerCase().includes(q)) &&
      (f.format === "all" || formatKeyOf(s.title.format) === f.format) &&
      (!f.genre || s.genres.includes(f.genre))
  );
  if (f.sort === "name")
    return found.sort((a, b) => a.title.title.localeCompare(b.title.title));
  if (f.sort === "score")
    return found.sort(
      (a, b) => (b.score ?? -1) - (a.score ?? -1) || byPopularity(a, b)
    );
  return found.sort(byPopularity);
}

/** Genres of these shows, most common first. */
export function genresOf(shows: SeasonTitle[]): string[] {
  const counts = new Map<string, number>();
  for (const s of shows)
    for (const g of s.genres) counts.set(g, (counts.get(g) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([g]) => g);
}
