import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  getUserProfileData,
  canViewFullSuspendedProfile,
} from "@/features/profile";
import {
  getFollowCounts,
  getFollowRelationship,
  getFollowersList,
  getFollowingList,
  getPendingFollowRequests,
} from "@/features/follows/queries";
import { getUserCollections } from "@/features/collections/queries";
import { getTasteMatchChip } from "@/features/taste/compare";
import {
  getFeaturedBadges,
  type UserBadgeView,
} from "@/features/badges/queries";
import { evaluateBadgesForUser } from "@/features/badges/evaluate";
import { ProfileClientView } from "./profile-client";
import { getPlatformFeatures } from "@/features/platform/config";
import { getProfileEconomy } from "@/features/economy/queries";
import { getRightNow, getVerdictBreakdown } from "@/features/discovery/queries";
import { ProfileHighlights } from "@/components/profile/profile-highlights";
import { getTrustedCriticIds } from "@/features/platform/extras";
import { Metadata } from "next";
import { getCachedSeoIndexingSetting } from "@/features/admin/settings-query";
import {
  getSiteUrl,
  isMasterIndexingAllowed,
  buildSeoMetadata,
  isProfileIndexable,
  sanitizeSeoDescription,
} from "@/features/seo/rules";
import { JsonLd, getProfilePageJsonLd } from "@/features/seo/json-ld";

export const dynamic = "force-dynamic";

import { getProfileVerdicts } from "@/features/profile/queries";
import { parseProfileTab } from "@/features/profile/profile-tab";

interface PageProps {
  params: Promise<{ username: string }>;
  searchParams?: Promise<{ tab?: string | string[] }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username } = await params;
  const cleanUsername = decodeURIComponent(username).toLowerCase().trim();

  const siteUrl = getSiteUrl();
  const setting = await getCachedSeoIndexingSetting();
  const masterIndexingAllowed = isMasterIndexingAllowed({
    appSettingEnabled: setting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  // Evaluate public indexing eligibility using guest visibility (viewerId = null)
  const { profile } = await getUserProfileData(cleanUsername, undefined, {
    viewerIsAdmin: false,
  });

  if (!profile) {
    return buildSeoMetadata({
      title: "Profile Not Found — Kanon Light",
      description: "User profile not found.",
      pathname: `/u/${cleanUsername}`,
      isIndexable: false,
      masterIndexingAllowed,
      siteUrl,
    });
  }

  const hasContent =
    (profile.stats?.totalReviews ?? 0) > 0 ||
    (profile.libraryItems?.length ?? 0) > 0 ||
    (profile.favorites?.length ?? 0) > 0;

  const isIndexable = isProfileIndexable({
    isPrivate: profile.isPrivate,
    isSuspended: profile.isSuspended,
    hasContent,
  });

  const description = sanitizeSeoDescription(
    profile.bio,
    `View @${profile.username}'s anime, manga, and manhwa library, reviews, and collections on Kanon Light.`
  );

  return buildSeoMetadata({
    title: `@${profile.username} — Kanon Light Profile`,
    description,
    pathname: `/u/${profile.username}`,
    isIndexable,
    masterIndexingAllowed,
    siteUrl,
  });
}
export default async function ProfilePage({ params, searchParams }: PageProps) {
  const { username: rawUsername } = await params;
  const initialTab = parseProfileTab((await searchParams)?.tab);
  const cleanUsername = decodeURIComponent(rawUsername).toLowerCase().trim();

  const session = await getCurrentUser();
  const currentUserId = session?.user.id || null;
  const viewerIsAdmin = session?.profile?.role === "admin";

  const {
    profile,
    isOwner,
    isPrivateRestricted,
    isBlockedRestricted = false,
    isBlockedByMe = false,
    isBlockedByThem = false,
  } = await getUserProfileData(cleanUsername, currentUserId || undefined, {
    viewerIsAdmin,
  });

  if (!profile) {
    notFound();
  }

  const showFullSuspended = canViewFullSuspendedProfile({
    isTargetSuspended: profile.isSuspended ?? false,
    viewerRole: session?.profile?.role,
    viewerId: currentUserId,
    targetId: profile.id,
  });

  if (profile.isSuspended && !showFullSuspended) {
    return (
      <ProfileClientView
        profile={profile}
        isOwner={false}
        isSuspendedRestricted={true}
        followCounts={{ followersCount: 0, followingCount: 0 }}
        initialIsFollowing={false}
        initialIsPending={false}
        followersList={[]}
        followingList={[]}
        pendingRequests={[]}
        collections={[]}
      />
    );
  }

  // Fetch social & taste match data in parallel (if blocked in either direction, zero out social data to prevent leaking)
  const shouldComputeTasteMatch = Boolean(
    currentUserId &&
    !isOwner &&
    !profile.isSuspended &&
    !isBlockedRestricted &&
    !isPrivateRestricted
  );

  const [
    followCounts,
    followRelationship,
    followersList,
    followingList,
    pendingRequests,
    collections,
    tasteMatch,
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
      : getUserCollections(profile.id, currentUserId, {
          viewerIsAdmin,
        }),
    shouldComputeTasteMatch
      ? getTasteMatchChip(currentUserId!, cleanUsername, { viewerIsAdmin })
      : Promise.resolve(null),
  ]);

  const siteUrl = getSiteUrl();
  const isEligibleForStructuredData =
    Boolean(siteUrl) &&
    !profile.isPrivate &&
    !profile.isSuspended &&
    !isBlockedRestricted;

  // Evaluator wiring: only evaluate when the signed-in viewer is the profile owner
  if (isOwner && currentUserId) {
    try {
      await evaluateBadgesForUser(currentUserId);
    } catch (err) {
      console.error("[Badges] Profile evaluation failed:", err);
    }
  }

  const canViewBadges =
    !isPrivateRestricted &&
    !isBlockedRestricted &&
    (!profile.isSuspended || showFullSuspended);

  let featuredBadges: UserBadgeView[] = [];
  if (canViewBadges) {
    try {
      featuredBadges = await getFeaturedBadges(profile.id);
    } catch (err) {
      console.error("[Badges] Failed to load featured badges:", err);
    }
  }

  const platformFeatures = await getPlatformFeatures();
  const isTrustedCritic = platformFeatures.trustedCritics
    ? (await getTrustedCriticIds([profile.id])).length > 0
    : false;
  const canShowHighlights =
    platformFeatures.profileV2 &&
    !isPrivateRestricted &&
    !isBlockedRestricted &&
    (!profile.isSuspended || showFullSuspended);
  const canShowEconomy =
    platformFeatures.economy &&
    !isPrivateRestricted &&
    !isBlockedRestricted &&
    !profile.isSuspended;
  const profileEconomy = canShowEconomy
    ? await getProfileEconomy(profile.id)
    : null;
  // Verdicts tab: same visibility as the library tab, behind its switch.
  const profileVerdicts =
    platformFeatures.profileVerdicts &&
    !isPrivateRestricted &&
    !isBlockedRestricted &&
    (!profile.isSuspended || showFullSuspended)
      ? await getProfileVerdicts(profile.id)
      : null;
  const [verdictBreakdown, rightNow] = canShowHighlights
    ? await Promise.all([
        getVerdictBreakdown(profile.id),
        getRightNow(profile.id, 4),
      ])
    : [null, null];

  return (
    <>
      {isEligibleForStructuredData && siteUrl && (
        <JsonLd
          data={getProfilePageJsonLd({
            username: profile.username,
            displayName: profile.displayName,
            bio: profile.bio,
            profileUrl: `${siteUrl}/u/${profile.username}`,
          })}
        />
      )}
      <ProfileClientView
        profile={profile}
        isOwner={isOwner}
        isPrivateRestricted={isPrivateRestricted}
        isBlockedRestricted={isBlockedRestricted}
        featuredBadges={featuredBadges}
        currentUserId={currentUserId}
        followCounts={followCounts}
        initialIsFollowing={followRelationship.isFollowing}
        initialIsPending={followRelationship.isPending}
        initialIsBlockedByMe={isBlockedByMe}
        initialIsBlockedByThem={isBlockedByThem}
        initialTab={
          initialTab === "verdicts" && !profileVerdicts ? "library" : initialTab
        }
        verdicts={profileVerdicts}
        followersList={followersList}
        followingList={followingList}
        pendingRequests={pendingRequests}
        collections={collections}
        tasteMatchPercent={tasteMatch?.matchPercent ?? null}
        isTasteTwin={tasteMatch?.isTasteTwin ?? false}
        isTrustedCritic={isTrustedCritic}
        economy={
          profileEconomy
            ? {
                level: profileEconomy.level,
                aura: profileEconomy.aura,
                frameClassName: profileEconomy.frame?.className ?? null,
                bannerClassName: profileEconomy.banner?.className ?? null,
              }
            : null
        }
        highlights={
          canShowHighlights ? (
            <ProfileHighlights
              breakdown={verdictBreakdown}
              rightNow={rightNow}
            />
          ) : undefined
        }
      />
    </>
  );
}
