import { notFound } from "next/navigation";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/get-user";
import { MOCK_CURRENT_USER } from "@/lib/mock/data";
import { UserProfile } from "@/lib/types";
import { ProfileClientView } from "./profile-client";
import { Metadata } from "next";

interface PageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `@${username} — Kanon Light Profile`,
    description: `View ${username}'s anime, manga, and manhwa library and reviews on Kanon Light.`,
  };
}

export default async function ProfilePage({ params }: PageProps) {
  const { username: rawUsername } = await params;
  const cleanUsername = decodeURIComponent(rawUsername).toLowerCase().trim();

  const session = await getCurrentUser();
  const currentUserId = session?.user.id;

  let dbProfile = null;

  if (process.env.DATABASE_URL) {
    try {
      const rows = await db
        .select()
        .from(profiles)
        .where(eq(sql`lower(${profiles.username})`, cleanUsername))
        .limit(1);

      if (rows.length > 0) {
        dbProfile = rows[0];
      }
    } catch (err) {
      console.error("Failed to query profile:", err);
    }
  }

  // Handle mock profile fallback for testing/demo
  if (!dbProfile && cleanUsername === "kanon_pilot") {
    return (
      <ProfileClientView
        profile={MOCK_CURRENT_USER}
        isOwner={currentUserId === MOCK_CURRENT_USER.id}
      />
    );
  }

  if (!dbProfile) {
    // If user is viewing their own profile without DB setup
    if (
      session?.profile &&
      session.profile.username.toLowerCase() === cleanUsername
    ) {
      dbProfile = session.profile;
    } else {
      notFound();
    }
  }

  const isOwner = Boolean(currentUserId && currentUserId === dbProfile.id);

  // If private and not owner, show private state
  if (dbProfile.isPrivate && !isOwner) {
    return (
      <div className="flex min-h-[60vh] w-full flex-col items-center justify-center px-4 py-16 text-center">
        <div className="bg-surface-2 text-muted mx-auto flex h-16 w-16 items-center justify-center rounded-full">
          <span className="text-2xl font-bold">🔒</span>
        </div>
        <h1 className="font-heading text-text mt-4 text-xl font-bold">
          This profile is private
        </h1>
        <p className="text-text-secondary mt-1 max-w-sm text-xs">
          @{dbProfile.username} has set their profile and library to private.
        </p>
      </div>
    );
  }

  const joinDate = new Date(dbProfile.createdAt).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const displayName = dbProfile.displayName || dbProfile.username;
  const initials = displayName.slice(0, 2).toUpperCase();

  const userProfile: UserProfile = {
    id: dbProfile.id,
    username: dbProfile.username,
    displayName,
    initials,
    color: dbProfile.avatarColor,
    bio: dbProfile.bio || "No bio provided yet.",
    joinedDate: `Joined ${joinDate}`,
    isPrivate: dbProfile.isPrivate,
    // Sample stats & items for UI showcase until Phase 4 & 5
    stats: MOCK_CURRENT_USER.stats,
    verdictCounts: MOCK_CURRENT_USER.verdictCounts,
    favorites: MOCK_CURRENT_USER.favorites,
    libraryItems: MOCK_CURRENT_USER.libraryItems,
    recentReviews: MOCK_CURRENT_USER.recentReviews,
  };

  return <ProfileClientView profile={userProfile} isOwner={isOwner} />;
}
