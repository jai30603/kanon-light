import type { ImportOrder } from "../adapters/tenrai";

/**
 * Checkpoint name suffix for an import run. Each order keeps its own
 * checkpoint, and a refresh pass keeps one apart from the full newest-first
 * backfill, so a short daily refresh never moves the backfill's position.
 */
export function operationSuffix(options: {
  order?: ImportOrder;
  refresh?: boolean;
}): string {
  if (options.refresh) return "_newest_refresh";
  return options.order === "newest" ? "_newest" : "";
}
