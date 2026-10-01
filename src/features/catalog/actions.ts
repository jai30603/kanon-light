"use server";

import {
  listTitlesWithTrailers,
  TrailersFilters,
  TrailersResult,
} from "./queries";

export async function loadMoreTrailersAction(
  filters: TrailersFilters
): Promise<{ success: boolean; data?: TrailersResult; error?: string }> {
  try {
    const data = await listTitlesWithTrailers(filters);
    return { success: true, data };
  } catch (err) {
    console.error("Failed to load more trailers:", err);
    return { success: false, error: "Failed to load trailers." };
  }
}
