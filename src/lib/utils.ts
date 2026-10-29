import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Validates and sanitizes internal redirect URLs.
 * Ensures the target URL starts with a single "/" and does NOT:
 * - Start with "//" or "/\" (protocol-relative or Windows-style evasion)
 * - Contain schemes (http:, https:, javascript:, data:, etc.)
 * - Contain backslashes or carriage/control characters
 * - Contain encoded bypasses (%2F%2F, %5C, etc.)
 *
 * If invalid, empty, or external, safely falls back to "/".
 */
export function sanitizeNextParam(next: string | null | undefined): string {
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

  // Check URL-decoded variants to block %2F%2F, %5C, etc.
  try {
    const decoded = decodeURIComponent(trimmed);
    if (
      !decoded.startsWith("/") ||
      decoded.startsWith("//") ||
      decoded.startsWith("/\\") ||
      decoded.includes("\\") ||
      /[\r\n\t\0]/.test(decoded) ||
      /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(decoded)
    ) {
      return "/";
    }
  } catch {
    return "/";
  }

  return trimmed;
}

export const sanitizeNextUrl = sanitizeNextParam;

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

/**
 * Formats a Date or date string into human-friendly relative time (e.g. "just now", "5m ago", "2h ago", "3d ago", or "Jan 12").
 */
export function formatRelativeTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / (60 * 1000));
  const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
  const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
