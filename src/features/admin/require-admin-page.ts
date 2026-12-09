import "server-only";

import { redirect } from "next/navigation";
import { getCurrentUser, type CurrentUserSession } from "@/lib/auth/get-user";
import { isAdmin } from "@/features/admin/auth";
import { logger } from "@/lib/logger";

/**
 * Page-level guard for every route under /admin.
 *
 * Next.js renders a layout and its page in parallel, so the redirect in
 * src/app/admin/layout.tsx does not stop the page from running and streaming
 * its data. Every admin page must call this before fetching anything.
 *
 * Fails closed: redirects to "/" when the visitor is logged out, is not an
 * admin, is suspended, or when the auth or database check throws.
 */
export async function requireAdminPage(): Promise<CurrentUserSession> {
  let session: CurrentUserSession | null = null;
  let allowed = false;

  try {
    session = await getCurrentUser();
    if (session?.user && !session.profile?.isSuspended) {
      allowed = await isAdmin(session.user.id);
    }
  } catch (err) {
    logger.error("requireAdminPage check failed; failing closed", err);
    allowed = false;
  }

  // redirect() throws, so it must stay outside the try block above.
  if (!session?.user || !allowed) {
    redirect("/");
  }

  return session;
}
