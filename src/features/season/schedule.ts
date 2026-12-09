/**
 * Pure season and airing-time helpers. Shared by server and client.
 */
import type { SeasonName } from "./sql";

export const SEASONS: SeasonName[] = ["winter", "spring", "summer", "fall"];

export function seasonOf(date: Date): { season: SeasonName; year: number } {
  const m = date.getUTCMonth();
  return { season: SEASONS[Math.floor(m / 3)], year: date.getUTCFullYear() };
}

export function shiftSeason(
  s: { season: SeasonName; year: number },
  delta: number
): { season: SeasonName; year: number } {
  const idx = s.year * 4 + SEASONS.indexOf(s.season) + delta;
  return { season: SEASONS[((idx % 4) + 4) % 4], year: Math.floor(idx / 4) };
}

export function parseSeason(
  season: unknown,
  year: unknown,
  fallback: { season: SeasonName; year: number }
): { season: SeasonName; year: number } {
  const s = typeof season === "string" ? season.toLowerCase() : "";
  const y = typeof year === "string" ? Number.parseInt(year, 10) : NaN;
  if (
    !SEASONS.includes(s as SeasonName) ||
    !Number.isInteger(y) ||
    y < 1960 ||
    y > 2100
  ) {
    return fallback;
  }
  return { season: s as SeasonName, year: y };
}

export function seasonLabel(s: { season: SeasonName; year: number }): string {
  return `${s.season.charAt(0).toUpperCase()}${s.season.slice(1)} ${s.year}`;
}

/** Minutes east of UTC for `timeZone` at `at` (uses Intl, no dependency). */
export function zoneOffsetMinutes(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute")
  );
  return Math.round((asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000);
}

/**
 * The next moment a weekly slot airs at or after `now`.
 * `dayOfWeek` 0 = Sunday; `timeLocal` "HH:MM" in `timeZone` (null = midnight).
 */
export function nextAiring(
  slot: { dayOfWeek: number; timeLocal: string | null; timeZone: string },
  now: Date
): Date {
  const [h, m] = (slot.timeLocal ?? "00:00").split(":").map(Number);
  const offset = zoneOffsetMinutes(slot.timeZone, now);
  // "Wall clock" now in the slot's zone, expressed as a UTC timestamp.
  const wall = new Date(now.getTime() + offset * 60000);
  const candidate = new Date(
    Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate(), h, m)
  );
  let days = (slot.dayOfWeek - wall.getUTCDay() + 7) % 7;
  if (days === 0 && candidate.getTime() < wall.getTime()) days = 7;
  candidate.setUTCDate(candidate.getUTCDate() + days);
  return new Date(candidate.getTime() - offset * 60000);
}
