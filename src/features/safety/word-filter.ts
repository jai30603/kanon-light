/**
 * Word filter and new-account limits: pure rules (client and server safe).
 */

const LEET: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
};

/**
 * Lowercases, maps common look-alike characters, strips accents and turns
 * every run of non-letters into one space, so "B.a.D" and "b4d" match "bad".
 */
export function normalizeForFilter(text: string): string {
  const mapped = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[013457@$]/g, (c) => LEET[c] ?? c);
  // Join single letters split by punctuation ("b.a.d" -> "bad").
  const joined = mapped.replace(/\b([a-z])[^a-z\s]+(?=[a-z]\b)/g, "$1");
  return ` ${joined.replace(/[^a-z]+/g, " ").trim()} `;
}

/** Returns the first blocked word found as a whole word or phrase, or null. */
export function findBlockedWord(
  text: string,
  words: readonly string[]
): string | null {
  if (words.length === 0) return null;
  const hay = normalizeForFilter(text);
  for (const w of words) {
    const needle = normalizeForFilter(w);
    if (needle.trim().length >= 2 && hay.includes(needle)) return w;
  }
  return null;
}

export const WORD_FILTER_ERROR =
  "Please rephrase: this includes words our community guidelines don't allow.";

/** Hours an account counts as new. */
export const NEW_ACCOUNT_HOURS = 24;

export function isNewAccount(
  createdAt: Date | string,
  now: Date = new Date()
): boolean {
  return (
    now.getTime() - new Date(createdAt).getTime() <
    NEW_ACCOUNT_HOURS * 3600 * 1000
  );
}

/** New accounts get a third of the normal limit (at least 1). */
export function limitFor(base: number, isNew: boolean): number {
  return isNew ? Math.max(1, Math.floor(base / 3)) : base;
}

/** Max words the admin list may hold (matches the settings schema). */
export const MAX_FILTER_WORDS = 500;

/**
 * Turns the admin textarea (one word or phrase per line, or comma
 * separated) into a clean list: trimmed, lowercased, 2-40 characters,
 * de-duplicated, sorted, at most MAX_FILTER_WORDS.
 */
export function parseWordList(text: string): string[] {
  const seen = new Set<string>();
  for (const raw of text.split(/[\n,]+/)) {
    const w = raw.trim().toLowerCase().replace(/\s+/g, " ");
    if (w.length >= 2 && w.length <= 40) seen.add(w);
  }
  return [...seen].sort().slice(0, MAX_FILTER_WORDS);
}
