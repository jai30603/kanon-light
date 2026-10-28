/**
 * Pure business rules and cursor utilities for Collections Directory.
 */

/**
 * Escapes PostgreSQL LIKE/ILIKE pattern wildcard characters: %, _, and \
 */
export function escapeLikePattern(input: string): string {
  return input.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

export interface IsCollectionListableParams {
  isPublic: boolean;
  isCreatorPrivate: boolean;
  isCreatorSuspended: boolean;
  isAdminHidden: boolean;
  isDirectoryUnlisted: boolean;
  isBlocked: boolean;
  visibleTitleCount: number;
  isGlobalDirectoryEnabled: boolean;
}

/**
 * Pure decision function: determines if a collection may be listed in the public directory.
 * Must satisfy all constraints:
 * - Global directory switch is enabled
 * - Collection is marked public
 * - Creator profile is public (not private)
 * - Creator is not suspended
 * - Not admin hidden from directory
 * - Not unlisted from directory by owner
 * - No bidirectional block between creator and viewer
 * - Contains at least 1 visible, rights-gated title
 */
export function isCollectionListable(
  params: IsCollectionListableParams
): boolean {
  if (!params.isGlobalDirectoryEnabled) return false;
  if (!params.isPublic) return false;
  if (params.isCreatorPrivate) return false;
  if (params.isCreatorSuspended) return false;
  if (params.isAdminHidden) return false;
  if (params.isDirectoryUnlisted) return false;
  if (params.isBlocked) return false;
  if (params.visibleTitleCount <= 0) return false;
  return true;
}

export type DirectorySort = "newest" | "titles" | "discussed";

export interface DirectoryCursorData {
  id: string;
  createdAt: string;
  titleCount?: number;
  commentCount?: number;
}

/**
 * Encodes keyset pagination cursor into URL-safe base64.
 */
export function encodeDirectoryCursor(data: DirectoryCursorData): string {
  return Buffer.from(JSON.stringify(data)).toString("base64url");
}

/**
 * Decodes URL-safe base64 keyset cursor. Returns null on invalid input.
 */
export function decodeDirectoryCursor(
  cursorStr: string | null | undefined
): DirectoryCursorData | null {
  if (!cursorStr || typeof cursorStr !== "string") return null;
  try {
    const raw = Buffer.from(cursorStr, "base64url").toString("utf-8");
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.id !== "string" ||
      typeof parsed.createdAt !== "string"
    ) {
      return null;
    }
    return {
      id: parsed.id,
      createdAt: parsed.createdAt,
      titleCount:
        typeof parsed.titleCount === "number" ? parsed.titleCount : undefined,
      commentCount:
        typeof parsed.commentCount === "number"
          ? parsed.commentCount
          : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Pure function to calculate updated collection like count.
 * Guarantees that like count is never negative and rowsAffected <= 0 produces no change.
 */
export function calculateNextLikeCount(
  currentCount: number,
  action: "like" | "unlike",
  rowsAffected: number = 1
): number {
  const safeCurrent = Math.max(
    0,
    Number.isFinite(currentCount) ? currentCount : 0
  );
  if (rowsAffected <= 0) {
    return safeCurrent;
  }
  if (action === "like") {
    return safeCurrent + 1;
  }
  return Math.max(0, safeCurrent - 1);
}
