import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { logger } from "@/lib/logger";
import { getCurrentUser, type CurrentUserSession } from "@/lib/auth/get-user";

export interface ProfileRoleSubset {
  id?: string;
  role?: string | null;
  isSuspended?: boolean | null;
}

/**
 * Checks if a given user is an administrator via database-backed profile role.
 * Accepts either a user UUID string or an already-loaded profile object to avoid redundant DB queries.
 */
export async function isAdmin(
  userOrProfile: string | ProfileRoleSubset | null | undefined
): Promise<boolean> {
  if (!userOrProfile) return false;

  if (
    typeof userOrProfile === "object" &&
    typeof userOrProfile.role === "string"
  ) {
    return userOrProfile.role === "admin";
  }

  const userId =
    typeof userOrProfile === "string" ? userOrProfile : userOrProfile.id;
  if (!userId) return false;

  try {
    const [profile] = await db
      .select({ role: schema.profiles.role })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, userId))
      .limit(1);

    return profile?.role === "admin";
  } catch (err) {
    logger.error("isAdmin lookup error", err);
    return false;
  }
}

/**
 * Checks if a user is currently suspended.
 * Suspended users can log in and read content, but are blocked from creating new content.
 */
export async function isUserSuspended(
  userOrProfile: string | ProfileRoleSubset | null | undefined
): Promise<boolean> {
  if (!userOrProfile) return false;

  if (
    typeof userOrProfile === "object" &&
    typeof userOrProfile.isSuspended === "boolean"
  ) {
    return userOrProfile.isSuspended;
  }

  const userId =
    typeof userOrProfile === "string" ? userOrProfile : userOrProfile.id;
  if (!userId) return false;

  try {
    const [profile] = await db
      .select({ isSuspended: schema.profiles.isSuspended })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, userId))
      .limit(1);

    return profile?.isSuspended ?? false;
  } catch (err) {
    logger.error("isUserSuspended lookup error", err);
    return false;
  }
}

/**
 * Convenience assertion helper for content-creation actions.
 * Returns an error object if the user is suspended, allowing callers to exit early.
 */
export async function assertCanPerformAction(
  userId: string
): Promise<{ allowed: boolean; error?: string }> {
  const suspended = await isUserSuspended(userId);
  if (suspended) {
    return {
      allowed: false,
      error: "Account suspended. You cannot create or modify content.",
    };
  }
  return { allowed: true };
}

/**
 * Convenience assertion helper for admin-only actions.
 * Verifies session, confirms database-backed admin role, and blocks suspended admins.
 * Takes no parameters to ensure credentials and roles are never client-supplied.
 */
export async function requireAdmin(): Promise<
  { ok: true; user: CurrentUserSession } | { ok: false; error: string }
> {
  const session = await getCurrentUser();
  if (!session?.user) {
    return { ok: false, error: "Authentication required." };
  }

  try {
    const [profile] = await db
      .select({
        role: schema.profiles.role,
        isSuspended: schema.profiles.isSuspended,
      })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, session.user.id))
      .limit(1);

    if (!profile || profile.role !== "admin") {
      return { ok: false, error: "Forbidden: Administrative access required." };
    }

    if (profile.isSuspended) {
      return {
        ok: false,
        error: "Account suspended. Administrative access blocked.",
      };
    }

    return { ok: true, user: session };
  } catch (err) {
    logger.error("requireAdmin lookup error", err);
    return { ok: false, error: "Authentication check failed." };
  }
}
