import { createClient } from "@/lib/supabase/server";
import { db } from "@/db";
import { profiles, type Profile } from "@/db/schema";
import { eq } from "drizzle-orm";
import { User } from "@supabase/supabase-js";
import { RESERVED_USERNAMES } from "@/lib/validation/auth";

import { cache } from "react";
import { logger } from "@/lib/logger";
export {
  requireActiveUser,
  evaluateUserActiveStatus,
  isSuspensionPathAllowlisted,
  SUSPENSION_ALLOWLISTED_ACTIONS,
  type SuspensionAllowlistedAction,
  type RequireActiveUserOptions,
  type RequireActiveUserResult,
} from "./active-user";

export interface CurrentUserSession {
  user: User;
  profile: Profile;
}

/**
 * Server-only helper to fetch authenticated Supabase user and their DB profile.
 * If the user is authenticated but has no profiles record, one is automatically
 * created with a safe generated username.
 * Returns null if unauthenticated.
 * Memoized per request using React.cache().
 */
export const getCurrentUser = cache(
  async function getCurrentUser(): Promise<CurrentUserSession | null> {
    try {
      const supabase = await createClient();
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        return null;
      }

      let profile: Profile | undefined;

      const fallbackUsername = `user_${user.id.replace(/-/g, "").slice(0, 8)}`;
      const rawUsername = user.user_metadata?.username;
      const cleanUsername =
        typeof rawUsername === "string"
          ? rawUsername
              .toLowerCase()
              .trim()
              .replace(/[^a-z0-9_]/g, "")
              .slice(0, 20)
          : "";

      const isReserved = RESERVED_USERNAMES.includes(
        cleanUsername as (typeof RESERVED_USERNAMES)[number]
      );

      const initialUsername =
        cleanUsername.length >= 3 && !isReserved
          ? cleanUsername
          : fallbackUsername;

      const initialDisplayName =
        user.user_metadata?.display_name ||
        user.user_metadata?.username ||
        "Fan";

      const initialAvatarColor =
        user.user_metadata?.avatar_color || "text-primary";

      if (process.env.DATABASE_URL || process.env.NODE_ENV === "test") {
        let rows: Profile[];
        try {
          rows = await db
            .select()
            .from(profiles)
            .where(eq(profiles.id, user.id))
            .limit(1);
        } catch (dbErr: unknown) {
          // FAIL CLOSED: If the database select throws (connection error, timeout, missing column, etc.),
          // do NOT fabricate a profile. Log the error and return null so the user is treated as
          // signed out and protected routes redirect to /login.
          console.error(
            "Critical: Failed to load user profile from database. Failing closed.",
            dbErr
          );
          logger.error(
            "Critical: Failed to load user profile from database. Failing closed.",
            dbErr
          );
          return null;
        }

        if (rows.length > 0) {
          // Row exists: return it exactly as loaded, preserving real role and isSuspended state.
          profile = rows[0];
        } else {
          // Select succeeded and returned zero rows: a brand-new signup whose profile row does not exist yet.
          // Try creating the profile row in the database.
          try {
            const inserted = await db
              .insert(profiles)
              .values({
                id: user.id,
                username: initialUsername,
                displayName: initialDisplayName,
                avatarColor: initialAvatarColor,
                isPrivate: false,
              })
              .onConflictDoNothing()
              .returning();

            if (inserted.length > 0) {
              profile = inserted[0];
            } else {
              const refetched = await db
                .select()
                .from(profiles)
                .where(eq(profiles.id, user.id))
                .limit(1);
              if (refetched.length > 0) {
                profile = refetched[0];
              }
            }
          } catch {
            // If unique collision on username, retry once with deterministic fallback username
            try {
              const retryInserted = await db
                .insert(profiles)
                .values({
                  id: user.id,
                  username: fallbackUsername,
                  displayName: initialDisplayName,
                  avatarColor: initialAvatarColor,
                  isPrivate: false,
                })
                .onConflictDoNothing()
                .returning();

              if (retryInserted.length > 0) {
                profile = retryInserted[0];
              }
            } catch {
              // Insertion failed
            }
          }

          // If still no profile row in DB, build minimal in-memory profile.
          // This fallback is safe ONLY because the select succeeded and returned ZERO rows:
          // a brand-new user with no profile row cannot possibly be suspended or an admin.
          // Least privilege enforced: role is strictly "user", isSuspended is false.
          if (!profile) {
            profile = {
              id: user.id,
              username: initialUsername,
              displayName: initialDisplayName,
              bio: user.user_metadata?.bio || null,
              avatarColor: initialAvatarColor,
              isPrivate: false,
              shareLikesWithFollowers: true,
              searchIndexingOptOut: false,
              tasteCircleOptOut: false,
              tasteRatingsChangedAt: new Date(),
              tasteComputedAt: null,
              tasteMatchNotifications: false,
              tasteLastNotifiedAt: null,
              role: "user",
              isSuspended: false,
              feedSeenAt: null,
              createdAt: new Date(user.created_at),
              updatedAt: new Date(),
            };
          }
        }
      } else {
        // Fallback profile for mock/build environments without DATABASE_URL
        profile = {
          id: user.id,
          username: initialUsername,
          displayName: initialDisplayName,
          bio: user.user_metadata?.bio || null,
          avatarColor: initialAvatarColor,
          isPrivate: false,
          shareLikesWithFollowers: true,
          searchIndexingOptOut: false,
          tasteCircleOptOut: false,
          tasteRatingsChangedAt: new Date(),
          tasteComputedAt: null,
          tasteMatchNotifications: false,
          tasteLastNotifiedAt: null,
          role: "user",
          isSuspended: false,
          feedSeenAt: null,
          createdAt: new Date(user.created_at),
          updatedAt: new Date(),
        };
      }

      return {
        user,
        profile: profile as Profile,
      };
    } catch (err: unknown) {
      // If Next.js throws DYNAMIC_SERVER_USAGE during static prerendering, rethrow it so Next.js marks the page dynamic
      if (
        err &&
        typeof err === "object" &&
        "digest" in err &&
        typeof (err as { digest: unknown }).digest === "string" &&
        (err as { digest: string }).digest.includes("DYNAMIC_SERVER_USAGE")
      ) {
        throw err;
      }
      return null;
    }
  }
);
