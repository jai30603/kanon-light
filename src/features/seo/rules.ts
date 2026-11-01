import type { Metadata } from "next";
import { cleanSynopsis } from "@/lib/utils";

export const DEFAULT_BRAND_TITLE =
  "Kanon Light — Social Media for Anime, Manga & Manhwa Fans";
export const DEFAULT_BRAND_DESCRIPTION =
  "Track your anime, manga, and manhwa library, share ratings and reviews, and connect with fellow fans.";
export const STATIC_OG_IMAGE_PATH = "/og-image.png";

/**
 * Returns the configured public site URL from NEXT_PUBLIC_SITE_URL.
 * Strips any trailing slash and validates URL structure.
 * Returns null if missing or invalid.
 */
export function getSiteUrl(): string | null {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!envUrl) return null;
  try {
    const parsed = new URL(envUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    // Return origin + pathname without trailing slash
    return parsed.origin.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Evaluates whether master search indexing is permitted:
 * Must satisfy all three:
 * 1. Database master switch seo_indexing_enabled.enabled === true
 * 2. NODE_ENV === 'production'
 * 3. Valid NEXT_PUBLIC_SITE_URL present
 */
export function isMasterIndexingAllowed(params: {
  appSettingEnabled: boolean;
  nodeEnv?: string;
  siteUrl?: string | null;
}): boolean {
  const { appSettingEnabled, nodeEnv = process.env.NODE_ENV, siteUrl } = params;

  if (nodeEnv !== "production") {
    return false;
  }
  if (!appSettingEnabled) {
    return false;
  }
  if (!siteUrl) {
    return false;
  }
  try {
    const parsed = new URL(siteUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
  } catch {
    return false;
  }

  return true;
}

/**
 * Builds a clean canonical URL for a path.
 * Strips query parameters and hashes, normalizes multiple slashes.
 */
export function getCanonicalUrl(
  pathname: string,
  siteUrl?: string | null
): string {
  const base = siteUrl || getSiteUrl() || "https://kanonlight.com";
  // Remove query strings and hashes
  const cleanPath = pathname.split("?")[0]?.split("#")[0] || "/";
  const normalizedPath = cleanPath.startsWith("/")
    ? cleanPath
    : `/${cleanPath}`;
  // Remove trailing slashes unless it is root '/'
  const trimmed =
    normalizedPath.length > 1
      ? normalizedPath.replace(/\/+$/, "")
      : normalizedPath;
  return `${base.replace(/\/+$/, "")}${trimmed}`;
}

/**
 * Sanitizes plain text descriptions for meta descriptions:
 * - Strips synopsis ingestion artifacts ([Written by MAL Rewrite], (Source: ...))
 * - Strips HTML tags
 * - Strips markdown links and emphasis
 * - Normalizes whitespace
 * - Truncates to max 160 characters on word boundaries without spoilers
 */
export function sanitizeSeoDescription(
  text: string | null | undefined,
  fallback = DEFAULT_BRAND_DESCRIPTION
): string {
  if (!text) return fallback;

  // 1. Ingestion cleanup
  let cleaned = cleanSynopsis(text);

  // 2. Strip HTML tags
  cleaned = cleaned.replace(/<[^>]*>/g, " ");

  // 3. Strip Markdown links [text](url) -> text
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  // 4. Strip Markdown formatting symbols
  cleaned = cleaned.replace(/[*_~`#>]/g, "");

  // 5. Normalize whitespace
  cleaned = cleaned.replace(/\s+/g, " ").trim();

  if (!cleaned) return fallback;

  // 6. Truncate safely to 160 chars
  const MAX_LEN = 160;
  if (cleaned.length <= MAX_LEN) {
    return cleaned;
  }

  const truncated = cleaned.slice(0, MAX_LEN - 3);
  const lastSpace = truncated.lastIndexOf(" ");
  if (lastSpace > 80) {
    return `${truncated.slice(0, lastSpace)}...`;
  }
  return `${truncated}...`;
}

/**
 * Checks if deep link query parameters exist in the request searchParams.
 * Any URL containing ?review=, ?comment=, or ?comments= must never be indexed.
 */
export function hasDeepLinkParams(
  searchParams?: Record<string, string | string[] | undefined> | URLSearchParams
): boolean {
  if (!searchParams) return false;
  if (searchParams instanceof URLSearchParams) {
    return (
      searchParams.has("review") ||
      searchParams.has("comment") ||
      searchParams.has("comments")
    );
  }
  return Boolean(
    searchParams.review !== undefined ||
    searchParams.comment !== undefined ||
    searchParams.comments !== undefined
  );
}

/**
 * Determines whether a title page is eligible for search engine indexing.
 * Unpublished titles or deep links must never be indexed.
 */
export function isTitleIndexable(
  title: { isPublishable: boolean } | null | undefined,
  options?: { hasDeepLink?: boolean }
): boolean {
  if (!title) return false;
  if (!title.isPublishable) return false;
  if (options?.hasDeepLink) return false;
  return true;
}

/**
 * Determines whether a collection page is eligible for search engine indexing.
 * Must be public, listed in directory, not admin hidden, owned by active non-private non-opted-out user,
 * contain at least one publishable title, and have no deep links.
 */
export function isCollectionIndexable(
  collection:
    | {
        isPublic: boolean;
        directoryUnlisted?: boolean;
        adminHiddenFromDirectory?: boolean;
        itemCount?: number;
        owner?: {
          id?: string;
          username?: string;
          displayName?: string | null;
          avatarColor?: string;
          isPrivate?: boolean;
          isSuspended?: boolean;
          searchIndexingOptOut?: boolean;
        } | null;
      }
    | null
    | undefined,
  options?: { hasDeepLink?: boolean }
): boolean {
  if (!collection) return false;
  if (!collection.isPublic) return false;
  if (collection.directoryUnlisted) return false;
  if (collection.adminHiddenFromDirectory) return false;
  if (collection.itemCount !== undefined && collection.itemCount <= 0)
    return false;
  if (collection.owner?.isPrivate) return false;
  if (collection.owner?.isSuspended) return false;
  if (collection.owner?.searchIndexingOptOut) return false;
  if (options?.hasDeepLink) return false;
  return true;
}

/**
 * Determines whether a user profile is eligible for search engine indexing.
 * Private accounts, suspended accounts, opted-out accounts, and thin/empty profiles are noindexed.
 */
export function isProfileIndexable(
  profile:
    | {
        isPrivate?: boolean;
        isSuspended?: boolean;
        searchIndexingOptOut?: boolean;
        hasContent?: boolean;
      }
    | null
    | undefined,
  options?: { hasDeepLink?: boolean }
): boolean {
  if (!profile) return false;
  if (profile.isPrivate) return false;
  if (profile.isSuspended) return false;
  if (profile.searchIndexingOptOut) return false;
  if (profile.hasContent === false) return false;
  if (options?.hasDeepLink) return false;
  return true;
}

export interface BuildSeoMetadataOptions {
  title: string;
  description: string;
  pathname: string;
  isIndexable: boolean;
  masterIndexingAllowed: boolean;
  siteUrl?: string | null;
}

/**
 * Constructs standard Next.js Metadata:
 * - Strict canonical URL without parameters
 * - Static brand og-image (no user or 3rd-party image leaks)
 * - Robots index/follow based on master switch and page eligibility
 */
export function buildSeoMetadata(options: BuildSeoMetadataOptions): Metadata {
  const {
    title,
    description,
    pathname,
    isIndexable,
    masterIndexingAllowed,
    siteUrl,
  } = options;

  const canonicalUrl = getCanonicalUrl(pathname, siteUrl);
  const shouldIndex = masterIndexingAllowed && isIndexable;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "Kanon Light",
      locale: "en_US",
      type: "website",
      images: [
        {
          url: STATIC_OG_IMAGE_PATH,
          width: 1200,
          height: 630,
          alt: "Kanon Light",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [STATIC_OG_IMAGE_PATH],
    },
    robots: shouldIndex
      ? {
          index: true,
          follow: true,
        }
      : {
          index: false,
          follow: false,
        },
  };
}
