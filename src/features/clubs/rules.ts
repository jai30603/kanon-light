/** Pure helpers for clubs. */

export const MAX_PINNED_POSTS = 3;
export const MAX_OWNED_CLUBS = 5;

export type ClubRole = "owner" | "moderator" | "member";

/** Lowercase, hyphenated slug from a club name. 3–40 chars, or null. */
export function slugifyClubName(name: string): string | null {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 34)
    .replace(/-+$/g, "");
  return slug.length >= 3 ? slug : null;
}

/** Next free slug: base, base-2, base-3, ... given the taken ones. */
export function nextFreeSlug(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export function canModerate(role: string | null | undefined): boolean {
  return role === "owner" || role === "moderator";
}

/**
 * Who may delete a club post or reply: its author, the club's owner or
 * moderators, or a site admin.
 */
export function canDeleteClubContent(o: {
  viewerId: string;
  authorId: string;
  viewerRole: string | null | undefined;
  viewerIsAdmin: boolean;
}): boolean {
  return (
    o.viewerId === o.authorId || canModerate(o.viewerRole) || o.viewerIsAdmin
  );
}
