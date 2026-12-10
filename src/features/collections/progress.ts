/** Pure helpers for "% seen" on collections. Safe on client and server. */

export interface CollectionProgress {
  seen: number;
  total: number;
  percent: number;
}

/**
 * How many of a collection's titles the viewer completed. Duplicates count
 * once; a title only counts as seen if it is in the collection.
 */
export function computeCollectionProgress(
  titleIds: string[],
  seenTitleIds: Iterable<string>
): CollectionProgress {
  const inCollection = new Set(titleIds);
  const seenSet = new Set<string>();
  for (const id of seenTitleIds) if (inCollection.has(id)) seenSet.add(id);
  const total = inCollection.size;
  const seen = seenSet.size;
  return {
    seen,
    total,
    percent: total === 0 ? 0 : Math.round((seen * 100) / total),
  };
}
