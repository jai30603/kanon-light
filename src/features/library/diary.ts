/**
 * Watch and read diary: library entries grouped by the month they were last
 * updated. Pure; safe on client and server. The library stores no separate
 * "finished on" date, so the diary is honest about using the update date.
 */

export interface DiaryEntryLike {
  title: { id: string };
  updatedAt: string;
}

export interface DiaryMonth<T> {
  /** "2026-05" */
  key: string;
  /** "May 2026" */
  label: string;
  entries: T[];
}

const MONTH = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Newest month first, newest entry first inside each month. Entries with an
 * unreadable date are dropped. With `onlyUnreviewed`, titles in
 * `reviewedTitleIds` are left out.
 */
export function groupDiaryByMonth<T extends DiaryEntryLike>(
  entries: T[],
  options: {
    reviewedTitleIds?: Iterable<string>;
    onlyUnreviewed?: boolean;
  } = {}
): DiaryMonth<T>[] {
  const reviewed = new Set(options.reviewedTitleIds ?? []);
  const dated = entries
    .map((e) => ({ e, t: Date.parse(e.updatedAt) }))
    .filter(({ e, t }) => {
      if (!Number.isFinite(t)) return false;
      return !(options.onlyUnreviewed && reviewed.has(e.title.id));
    })
    .sort((a, b) => b.t - a.t || a.e.title.id.localeCompare(b.e.title.id));

  const months: DiaryMonth<T>[] = [];
  for (const { e, t } of dated) {
    const d = new Date(t);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    let month = months[months.length - 1];
    if (!month || month.key !== key) {
      month = { key, label: MONTH.format(d), entries: [] };
      months.push(month);
    }
    month.entries.push(e);
  }
  return months;
}
