import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getUserProfileData } from "@/features/profile";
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

  const { profile, isOwner, isPrivateRestricted } = await getUserProfileData(
    cleanUsername,
    currentUserId
  );

  if (!profile) {
    notFound();
  }

  if (isPrivateRestricted) {
    return (
      <div className="flex min-h-[60vh] w-full flex-col items-center justify-center px-4 py-16 text-center">
        <div className="bg-surface-2 text-muted mx-auto flex h-16 w-16 items-center justify-center rounded-full">
          <span className="text-2xl font-bold">🔒</span>
        </div>
        <h1 className="font-heading text-text mt-4 text-xl font-bold">
          This profile is private
        </h1>
        <p className="text-text-secondary mt-1 max-w-sm text-xs">
          @{profile.username} has set their profile and library to private.
        </p>
      </div>
    );
  }

  return <ProfileClientView profile={profile} isOwner={isOwner} />;
}
