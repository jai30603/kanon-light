import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getUserProfileData } from "@/features/profile";
import {
  getFollowCounts,
  getFollowRelationship,
  getFollowersList,
  getFollowingList,
  getPendingFollowRequests,
} from "@/features/follows/queries";
import { getUserCollections } from "@/features/collections/queries";
import { ProfileClientView } from "./profile-client";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `@${username} — Kanon Light Profile`,
    description: `View ${username}'s anime, manga, and manhwa library, reviews, and collections on Kanon Light.`,
  };
}

export default async function ProfilePage({ params }: PageProps) {
  const { username: rawUsername } = await params;
  const cleanUsername = decodeURIComponent(rawUsername).toLowerCase().trim();

  const session = await getCurrentUser();
  const currentUserId = session?.user.id || null;

  const { profile, isOwner, isPrivateRestricted } = await getUserProfileData(
    cleanUsername,
    currentUserId || undefined
  );

  if (!profile) {
    notFound();
  }

  // Fetch social data in parallel
  const [
    followCounts,
    followRelationship,
    followersList,
    followingList,
    pendingRequests,
    collections,
  ] = await Promise.all([
    getFollowCounts(profile.id),
    getFollowRelationship(currentUserId, profile.id),
    getFollowersList(profile.id),
    getFollowingList(profile.id),
    isOwner && profile.isPrivate
      ? getPendingFollowRequests(profile.id)
      : Promise.resolve([]),
    isPrivateRestricted
      ? Promise.resolve([])
      : getUserCollections(profile.id, currentUserId),
  ]);

  return (
    <ProfileClientView
      profile={profile}
      isOwner={isOwner}
      isPrivateRestricted={isPrivateRestricted}
      currentUserId={currentUserId}
      followCounts={followCounts}
      initialIsFollowing={followRelationship.isFollowing}
      initialIsPending={followRelationship.isPending}
      followersList={followersList}
      followingList={followingList}
      pendingRequests={pendingRequests}
      collections={collections}
    />
  );
}
