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

  const {
    profile,
    isOwner,
    isPrivateRestricted,
    isBlockedRestricted = false,
    isBlockedByMe = false,
    isBlockedByThem = false,
  } = await getUserProfileData(cleanUsername, currentUserId || undefined);

  if (!profile) {
    notFound();
  }

  // Fetch social data in parallel (if blocked in either direction, zero out social data to prevent leaking)
  const [
    followCounts,
    followRelationship,
    followersList,
    followingList,
    pendingRequests,
    collections,
  ] = await Promise.all([
    isBlockedRestricted
      ? Promise.resolve({ followersCount: 0, followingCount: 0 })
      : getFollowCounts(profile.id),
    isBlockedRestricted || !currentUserId
      ? Promise.resolve({ isFollowing: false, isPending: false })
      : getFollowRelationship(currentUserId, profile.id),
    isBlockedRestricted ? Promise.resolve([]) : getFollowersList(profile.id),
    isBlockedRestricted ? Promise.resolve([]) : getFollowingList(profile.id),
    isOwner && profile.isPrivate
      ? getPendingFollowRequests(profile.id)
      : Promise.resolve([]),
    isPrivateRestricted || isBlockedRestricted
      ? Promise.resolve([])
      : getUserCollections(profile.id, currentUserId),
  ]);

  return (
    <ProfileClientView
      profile={profile}
      isOwner={isOwner}
      isPrivateRestricted={isPrivateRestricted}
      isBlockedRestricted={isBlockedRestricted}
      currentUserId={currentUserId}
      followCounts={followCounts}
      initialIsFollowing={followRelationship.isFollowing}
      initialIsPending={followRelationship.isPending}
      initialIsBlockedByMe={isBlockedByMe}
      initialIsBlockedByThem={isBlockedByThem}
      followersList={followersList}
      followingList={followingList}
      pendingRequests={pendingRequests}
      collections={collections}
    />
  );
}
