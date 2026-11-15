/**
 * URL validation and sanitization utilities.
 */

/**
 * Validates that a URL string is parseable and uses strictly http: or https: protocol,
 * with no user credentials (username/password) embedded.
 */
export function isValidHttpUrl(val: string | null | undefined): boolean {
  if (!val || typeof val !== "string") return false;
  const trimmed = val.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    // Reject embedded credentials (e.g. https://user:pass@example.com)
    if (parsed.username || parsed.password) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely parses and normalises external URLs for use in href / src attributes.
 * Returns the normalized URL string only for http: and https: protocols,
 * and undefined for any other scheme (javascript:, data:, file:, etc.),
 * invalid strings, or URLs containing credentials.
 */
export function safeExternalHref(
  url: string | null | undefined
): string | undefined {
  if (!url || typeof url !== "string") return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    if (parsed.username || parsed.password) {
      return undefined;
    }
    return parsed.href;
  } catch {
    return undefined;
  }
}
