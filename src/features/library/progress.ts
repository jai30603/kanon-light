/**
 * Library progress rules. Pure module, shared by the server action and the
 * library page so both agree.
 */

/** Total episodes (anime) or chapters (everything else), when known. */
export function progressTotal(title: {
  type: string;
  episodes?: number | null;
  chapters?: number | null;
}): number | null {
  const total = title.type === "anime" ? title.episodes : title.chapters;
  return typeof total === "number" && total > 0 ? total : null;
}

/**
 * The progress to store. Never below 0 or above a known total, and a
 * completed title with a known total counts every episode or chapter.
 * An unknown progress stays unknown, except that completing fills it.
 */
export function normalizeLibraryProgress(input: {
  status: string;
  progress: number | null | undefined;
  total: number | null;
}): number | null {
  const { status, total } = input;
  if (status === "completed" && total) return total;
  if (input.progress === null || input.progress === undefined) return null;
  const p = Math.max(0, Math.floor(input.progress));
  return total ? Math.min(p, total) : p;
}

/**
 * Short progress label for lists: "8 / 64 eps", "25 / 25 eps" (completed),
 * "12 ch" (unknown total) or "—" (no progress).
 */
export function formatLibraryProgress(input: {
  status: string;
  progress: number | null | undefined;
  type: string;
  episodes?: number | null;
  chapters?: number | null;
}): string {
  const total = progressTotal(input);
  const progress = normalizeLibraryProgress({
    status: input.status,
    progress: input.progress,
    total,
  });
  if (progress === null) return "—";
  const unit = input.type === "anime" ? "eps" : "ch";
  return total ? `${progress} / ${total} ${unit}` : `${progress} ${unit}`;
}
