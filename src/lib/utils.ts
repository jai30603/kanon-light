import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Validates and sanitizes internal redirect URLs.
 * Ensures the target URL starts with a single "/" and does NOT:
 * - Start with "//" (protocol-relative URL)
 * - Contain schemes (http:, https:, javascript:, data:, etc.)
 * - Contain backslashes or carriage/control characters
 *
 * If invalid, safely falls back to "/".
 */
export function sanitizeNextUrl(next: string | null | undefined): string {
  if (!next || typeof next !== "string") {
    return "/";
  }

  const trimmed = next.trim();

  // Must start with "/" and must NOT start with "//" or "/\"
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return "/";
  }

  // Must not contain schemes or control characters
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return "/";
  }

  // Reject URLs containing backslashes or control characters
  if (trimmed.includes("\\") || /[\r\n\t\0]/.test(trimmed)) {
    return "/";
  }

  return trimmed;
}

/**
 * Strips trailing attribution artifacts (e.g. "[Written by MAL Rewrite]", "(Source: ...)")
 * from synopsis text for clean UI presentation without touching underlying database records.
 */
export function cleanSynopsis(synopsis?: string | null): string {
  if (!synopsis) return "";

  let cleaned = synopsis.trim();

  // Repeatedly strip any trailing bracketed or parenthesized attribution credit
  const trailingCreditPatterns = [
    /\s*\[(?:written by|source:?|from)\s+[^\]]+\]\s*$/i,
    /\s*\((?:written by|source:?|from)\s+[^)]+\)\s*$/i,
    /\s*\[mal rewrite\]\s*$/i,
    /\s*\(mal rewrite\)\s*$/i,
  ];

  let matched = true;
  while (matched) {
    matched = false;
    for (const pattern of trailingCreditPatterns) {
      if (pattern.test(cleaned)) {
        cleaned = cleaned.replace(pattern, "").trim();
        matched = true;
      }
    }
  }

  return cleaned;
}
