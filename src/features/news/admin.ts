import "server-only";

/**
 * TEMPORARY ADMIN CHECK
 * ---------------------
 * Kanon Light currently does not have a database-level RBAC role system or role column on `profiles`.
 * For Phase 13 News moderation (approving/rejecting submissions) and posting official admin announcements,
 * admin authorization is enforced at the server layer via this check.
 *
 * Priority order:
 * 1. process.env.ADMIN_USER_ID (exact auth user ID match)
 * 2. process.env.ADMIN_EMAIL (case-insensitive auth user email match)
 * 3. Hardcoded fallback checks for owner/developer account (username 'admin' or designated admin emails).
 *
 * IMPORTANT: This is a temporary mechanism that should be migrated to a dedicated roles table or
 * Supabase custom claims before public release.
 */
export function isUserAdmin(user: {
  id: string;
  email?: string | null;
  username?: string | null;
}): boolean {
  if (process.env.ADMIN_USER_ID && user.id === process.env.ADMIN_USER_ID) {
    return true;
  }
  if (
    process.env.ADMIN_EMAIL &&
    user.email &&
    user.email.toLowerCase() === process.env.ADMIN_EMAIL.toLowerCase()
  ) {
    return true;
  }
  if (user.username && user.username.toLowerCase() === "admin") {
    return true;
  }
  const hardcodedAdminEmails = ["admin@kanonlight.com", "jaili@example.com"];
  if (user.email && hardcodedAdminEmails.includes(user.email.toLowerCase())) {
    return true;
  }
  return false;
}
