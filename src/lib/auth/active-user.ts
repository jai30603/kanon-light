import { getCurrentUser, type CurrentUserSession } from "./get-user";

export type SuspensionAllowlistedAction =
  | "logout"
  | "delete_review"
  | "delete_post"
  | "delete_comment"
  | "delete_collection"
  | "delete_account"
  | "read_suspended"
  | "appeal_suspension";

/**
 * Explicit allowlist of operations a suspended user is permitted to perform.
 * Any action outside this exact list is strictly forbidden for suspended accounts.
 */
export const SUSPENSION_ALLOWLISTED_ACTIONS = [
  "logout",
  "delete_review",
  "delete_post",
  "delete_comment",
  "delete_collection",
  "delete_account",
  "read_suspended",
  "appeal_suspension",
] as const;

export interface RequireActiveUserOptions {
  allowlistedAction?: SuspensionAllowlistedAction;
}

export type RequireActiveUserResult =
  | { ok: true; user: CurrentUserSession }
  | { ok: false; error: string; code: "unauthenticated" | "suspended" };

/**
 * Pure evaluation helper for checking active user requirements.
 */
export function evaluateUserActiveStatus(
  session: CurrentUserSession | null,
  options?: RequireActiveUserOptions
): RequireActiveUserResult {
  if (!session?.user) {
    return {
      ok: false,
      error: "Authentication required.",
      code: "unauthenticated",
    };
  }

  if (session.profile?.isSuspended) {
    if (
      options?.allowlistedAction &&
      SUSPENSION_ALLOWLISTED_ACTIONS.includes(options.allowlistedAction)
    ) {
      return { ok: true, user: session };
    }

    return {
      ok: false,
      error: "Account suspended. You cannot perform this action.",
      code: "suspended",
    };
  }

  return { ok: true, user: session };
}

/**
 * Central active-user guard.
 * Returns { ok: true, user } if the signed-in user is active, or if suspended and performing
 * an explicitly allowlisted action.
 * Returns { ok: false, error, code: 'unauthenticated' | 'suspended' } otherwise.
 */
export async function requireActiveUser(
  options?: RequireActiveUserOptions
): Promise<RequireActiveUserResult> {
  const session = await getCurrentUser();
  return evaluateUserActiveStatus(session, options);
}

/**
 * Pure route path check for suspension redirect enforcement.
 * Checks whether a given path is allowlisted for a suspended user to access.
 */
export function isSuspensionPathAllowlisted(pathname: string): boolean {
  if (!pathname) return false;
  const normalized = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  const exactAllowed = ["/suspended", "/login", "/logout", "/account-deleted"];
  if (exactAllowed.includes(normalized)) return true;
  if (normalized.startsWith("/auth/callback")) return true;
  if (normalized.startsWith("/_next")) return true;
  if (normalized.startsWith("/api/auth")) return true;
  if (
    /\.(ico|png|svg|jpg|jpeg|gif|webp|css|js|woff|woff2|map)$/i.test(normalized)
  ) {
    return true;
  }
  return false;
}
