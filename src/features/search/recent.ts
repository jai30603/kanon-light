/**
 * Recent searches, kept only in this browser's localStorage. Pure helpers
 * plus a guarded read/write; nothing is sent to the server.
 */
export const RECENT_SEARCHES_KEY = "kl-recent-searches";
export const MAX_RECENT_SEARCHES = 6;

/** Adds a query to the front, case-insensitive dedupe, trimmed, capped. */
export function addRecentSearch(list: string[], query: string): string[] {
  const q = query.trim().slice(0, 100);
  if (q.length < 2) return list;
  const rest = list.filter((x) => x.toLowerCase() !== q.toLowerCase());
  return [q, ...rest].slice(0, MAX_RECENT_SEARCHES);
}

/** Parses stored JSON; anything malformed becomes an empty list. */
export function parseRecentSearches(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v
      .filter((x): x is string => typeof x === "string" && x.trim().length >= 2)
      .map((x) => x.trim().slice(0, 100))
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function readRecentSearches(): string[] {
  try {
    return parseRecentSearches(
      window.localStorage.getItem(RECENT_SEARCHES_KEY)
    );
  } catch {
    return [];
  }
}

export function writeRecentSearches(list: string[]): void {
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list));
  } catch {
    // Private mode or storage full: recent searches are a convenience only.
  }
}
