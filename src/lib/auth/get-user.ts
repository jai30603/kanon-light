import { createClient } from "@/lib/supabase/server";
import { db } from "@/db";
import { profiles, type Profile } from "@/db/schema";
import { eq } from "drizzle-orm";
import { User } from "@supabase/supabase-js";

export interface CurrentUserSession {
  user: User;
  profile: Profile;
}

/**
 * Server-only helper to fetch authenticated Supabase user and their DB profile.
 * Returns null if unauthenticated.
 */
export async function getCurrentUser(): Promise<CurrentUserSession | null> {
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

    if (process.env.DATABASE_URL) {
      try {
        const rows = await db
          .select()
          .from(profiles)
          .where(eq(profiles.id, user.id))
          .limit(1);

        if (rows.length > 0) {
          profile = rows[0];
        }
      } catch (dbErr) {
        console.error("Error fetching user profile from database:", dbErr);
      }
    }

    // Fallback profile from user metadata if DB record is pending or in mock mode
    if (!profile) {
      const username =
        user.user_metadata?.username ||
        user.email
          ?.split("@")[0]
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, "") ||
        "user";

      profile = {
        id: user.id,
        username,
        displayName: user.user_metadata?.display_name || username,
        bio: user.user_metadata?.bio || null,
        avatarColor: user.user_metadata?.avatar_color || "text-primary",
        isPrivate: false,
        createdAt: new Date(user.created_at),
        updatedAt: new Date(),
      };
    }

    return {
      user,
      profile,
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
