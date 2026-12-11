/** Pure helpers for showing franchise links. */

const INVERSE: Record<string, string> = {
  Sequel: "Prequel",
  Prequel: "Sequel",
  "Parent Story": "Side Story",
  "Side Story": "Parent Story",
  "Full Story": "Summary",
  Summary: "Full Story",
};

/**
 * Label for a link, seen from the title being viewed. `inverse` means the
 * other title stored the link ("A's sequel is B" read on B's page: A is
 * B's prequel).
 */
export function relationLabel(relation: string, inverse: boolean): string {
  return inverse ? (INVERSE[relation] ?? relation) : relation;
}

const TYPE_HEADINGS: Record<string, string> = {
  anime: "Anime",
  manga: "Manga",
  manhwa: "Manhwa",
  novel: "Novels",
};

/** Groups entries by media type, keeping the given (release) order. */
export function groupByType<T extends { title: { type: string } }>(
  entries: T[]
): { type: string; heading: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const e of entries) {
    const list = groups.get(e.title.type) ?? [];
    list.push(e);
    groups.set(e.title.type, list);
  }
  return [...groups.entries()].map(([type, items]) => ({
    type,
    heading: TYPE_HEADINGS[type] ?? type,
    items,
  }));
}
