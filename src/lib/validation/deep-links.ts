import { z } from "zod";

const uuidSchema = z.string().uuid();

/**
 * Validates whether an input is a valid UUID string.
 */
export function isValidUuid(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  return uuidSchema.safeParse(raw.trim()).success;
}

/**
 * Validates deep link search parameters (e.g. review, comment, collection, or chat IDs).
 * Accepts a string, string[] (extracts the first item), or null/undefined.
 * Returns the valid UUID string, or null if missing, malformed, or not a valid UUID.
 * Silently ignores invalid parameters without throwing.
 */
export function validateDeepLinkParam(raw: unknown): string | null {
  if (!raw) return null;

  let candidate: unknown = raw;
  if (Array.isArray(raw)) {
    if (raw.length === 0) return null;
    candidate = raw[0];
  }

  if (typeof candidate !== "string") {
    return null;
  }

  const trimmed = candidate.trim();
  if (!trimmed) return null;

  const result = uuidSchema.safeParse(trimmed);
  return result.success ? result.data : null;
}
