/** Taste invite rules. Pure module. */

export type InviteState =
  "guest" | "self" | "taste_off" | "needs_ratings" | "ready";

/** What an invite landing page should offer the person who opened it. */
export function inviteState(o: {
  viewerId: string | null;
  targetId: string;
  tasteEnabled: boolean;
  viewerOptedOut: boolean;
  ratedCount: number;
  gate: number;
}): InviteState {
  if (!o.viewerId) return "guest";
  if (o.viewerId === o.targetId) return "self";
  if (!o.tasteEnabled || o.viewerOptedOut) return "taste_off";
  if (o.ratedCount < o.gate) return "needs_ratings";
  return "ready";
}

/** The shareable invite path for a username. */
export function invitePath(username: string): string {
  return `/join/${encodeURIComponent(username.toLowerCase())}`;
}

/** Usernames are 3–20 chars of a-z, 0-9 and underscore. */
export function isValidInviteUsername(raw: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(raw);
}
