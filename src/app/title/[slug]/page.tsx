import {
  getProfileExtras,
  getTrustedCriticIds,
} from "@/features/platform/extras";
import { applySpoilerShield } from "@/features/platform/spoiler-shield";
import { SpoilerShieldNotice } from "@/components/platform/spoiler-shield-notice";
import { getPlatformFeatures } from "@/features/platform/config";
import { TitleViewBeacon } from "@/components/catalog/title-view-beacon";
import { getEpisodeStats } from "@/features/season/queries";
import { EpisodeTracker } from "@/components/season/episode-tracker";
import { getFollowedVerdicts } from "@/features/discovery/queries";
import { FollowedVerdictsCard } from "@/components/discovery/followed-verdicts-card";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getTitleBySlug,
  getRelatedTitles,
  isDevUnpublishedMode,
  getUserTitleFavorite,
  getTitleFavoritesCount,
} from "@/features/catalog/queries";
import { getBatchSocialProof } from "@/features/social-proof/queries";
import {
  getUserRating,
  getTitleVerdictSummary,
} from "@/features/ratings/queries";
import { getUserTitleLibraryStatus } from "@/features/library/queries";
import {
  getTitleReviews,
  getSingleTitleReview,
} from "@/features/reviews/queries";
import { validateDeepLinkParam } from "@/lib/validation/deep-links";
import {
  getUserCollectionsForTitle,
  getPublicCollectionsFeaturingTitle,
} from "@/features/collections/queries";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getInterestStates } from "@/features/interest/queries";
import { FireButton } from "@/components/interest/fire-button";
import { getFranchise } from "@/features/franchise/queries";
import { FranchiseSection } from "@/components/title/franchise-section";
import { SessionUser } from "@/lib/types";
import { TitleClientView } from "./title-client";
import { DevBanner } from "@/components/layout/dev-banner";
import { getCachedSeoIndexingSetting } from "@/features/admin/settings-query";
import {
  getSiteUrl,
  isMasterIndexingAllowed,
  buildSeoMetadata,
  isTitleIndexable,
  sanitizeSeoDescription,
  hasDeepLinkParams,
} from "@/features/seo/rules";
import { JsonLd, getBreadcrumbListJsonLd } from "@/features/seo/json-ld";

export const revalidate = 0;

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{
    review?: string | string[];
    comment?: string | string[];
    comments?: string | string[];
  }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const resolvedSearchParams = (await searchParams) || {};
  const hasDeepLink = hasDeepLinkParams(resolvedSearchParams);

  const siteUrl = getSiteUrl();
  const setting = await getCachedSeoIndexingSetting();
  const masterIndexingAllowed = isMasterIndexingAllowed({
    appSettingEnabled: setting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  const result = await getTitleBySlug(slug);

  if (!result) {
    return buildSeoMetadata({
      title: "Title Not Found — Kanon Light",
      description: "Title not found on Kanon Light.",
      pathname: `/title/${slug}`,
      isIndexable: false,
      masterIndexingAllowed,
      siteUrl,
    });
  }

  const { title, raw } = result;

  // Rights gating: A non-publishable title must never leak title or synopsis into head metadata
  if (!raw.isPublishable) {
    return buildSeoMetadata({
      title: "Title Unavailable — Kanon Light",
      description: "This title is currently not available.",
      pathname: `/title/${slug}`,
      isIndexable: false,
      masterIndexingAllowed,
      siteUrl,
    });
  }

  const typeLabel =
    title.type === "anime"
      ? "Anime"
      : title.type === "manhwa"
        ? "Manhwa"
        : title.type === "novel"
          ? "Novel"
          : "Manga";

  const isIndexable = isTitleIndexable(
    { isPublishable: raw.isPublishable },
    { hasDeepLink }
  );

  const description = sanitizeSeoDescription(
    title.synopsis,
    `Discover community reviews and ratings for ${title.title} on Kanon Light.`
  );

  return buildSeoMetadata({
    title: `${title.title} (${typeLabel}) — Kanon Light`,
    description,
    pathname: `/title/${title.slug}`,
    isIndexable,
    masterIndexingAllowed,
    siteUrl,
  });
}

export default async function TitlePage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const resolvedSearchParams = (await searchParams) || {};
  const targetReviewId = validateDeepLinkParam(resolvedSearchParams.review);
  const result = await getTitleBySlug(slug);

  if (!result) {
    notFound();
  }

  const { title, attributionText } = result;
  const showDevBanner = isDevUnpublishedMode();
  const session = await getCurrentUser();
  const currentUser: SessionUser | null = session
    ? {
        id: session.user.id,
        username: session.profile.username,
        displayName: session.profile.displayName || session.profile.username,
        initials: (session.profile.displayName || session.profile.username)
          .slice(0, 2)
          .toUpperCase(),
        avatarColor: session.profile.avatarColor,
        isPrivate: session.profile.isPrivate,
        role: session.profile.role,
      }
    : null;

  const [
    related,
    userRating,
    userLibrary,
    verdictSummary,
    reviewsResult,
    userCollections,
    featuredCollections,
    initialIsFavorite,
    initialFavoritesCount,
    titleSocialProofMap,
  ] = await Promise.all([
    getRelatedTitles(title.id, 6),
    getUserRating(title.id, session?.user.id),
    getUserTitleLibraryStatus(title.id, session?.user.id),
    getTitleVerdictSummary(title.id),
    getTitleReviews(title.id, {
      sort: "likes",
      viewerUserId: session?.user.id,
      viewerIsAdmin: currentUser?.role === "admin",
    }),
    session?.user.id
      ? getUserCollectionsForTitle(session.user.id, title.id)
      : Promise.resolve([]),
    getPublicCollectionsFeaturingTitle(title.id, 5, {
      viewerId: session?.user.id,
      viewerIsAdmin: currentUser?.role === "admin",
    }),
    getUserTitleFavorite(title.id, session?.user.id),
    getTitleFavoritesCount(title.id),
    getBatchSocialProof({
      surface: "title_favorites",
      targetIds: [title.id],
      viewerId: session?.user.id,
      verb: "Favorited",
    }),
  ]);

  const titleSocialProof = titleSocialProofMap[title.id] || null;

  const platformFeatures = await getPlatformFeatures();
  const episodeStats =
    platformFeatures.checkins && title.type === "anime"
      ? await getEpisodeStats(title.id, session?.user.id ?? null)
      : null;
  const franchiseEntries = platformFeatures.franchise
    ? await getFranchise(title.id)
    : [];

  // 🔥 "Interested" vote, only while the title hasn't come out.
  const interestCard =
    platformFeatures.interestFire && title.status === "upcoming"
      ? await (async () => {
          const states = await getInterestStates(
            [title.id],
            session?.user.id ?? null
          );
          return (
            <section
              aria-label="Interest"
              className="border-border bg-surface flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border p-4"
            >
              <p className="text-text-secondary text-sm">
                Not out yet. Tap the fire if you&apos;re interested; the most
                fired titles show on the home page.
              </p>
              <FireButton
                variant="pill"
                titleId={title.id}
                titleName={title.title}
                initialTotal={states[title.id]?.total ?? 0}
                initialMine={states[title.id]?.mine ?? false}
              />
            </section>
          );
        })()
      : null;
  const followedVerdicts =
    platformFeatures.titleSocial && session?.user.id
      ? await getFollowedVerdicts(session.user.id, title.id)
      : [];

  let initialReviews = reviewsResult.items;
  if (targetReviewId && !initialReviews.some((r) => r.id === targetReviewId)) {
    const singleReview = await getSingleTitleReview(targetReviewId, {
      viewerUserId: session?.user.id,
      viewerIsAdmin: currentUser?.role === "admin",
    });
    if (singleReview && singleReview.titleSlug === title.slug) {
      initialReviews = [singleReview, ...initialReviews];
    }
  }

  const viewerExtras = platformFeatures.spoilerShield
    ? await getProfileExtras(session?.user.id)
    : null;
  const shield = applySpoilerShield(initialReviews, {
    shieldOn: Boolean(viewerExtras?.spoilerShield),
    viewerId: session?.user.id ?? null,
    viewerStatus: userLibrary?.status ?? null,
    keepId: targetReviewId,
  });
  initialReviews = shield.visible;
  const trustedCriticIds = platformFeatures.trustedCritics
    ? await getTrustedCriticIds(initialReviews.map((r) => r.userId))
    : [];

  const reviewIds = initialReviews.map((r) => r.id);
  const reviewsSocialProof = await getBatchSocialProof({
    surface: "review_likes",
    targetIds: reviewIds,
    viewerId: session?.user.id,
    verb: "Liked",
  });

  const siteUrl = getSiteUrl();
  const hasDeepLink = hasDeepLinkParams(resolvedSearchParams);
  const isEligibleForStructuredData =
    Boolean(siteUrl) && result.raw.isPublishable && !hasDeepLink;

  return (
    <div className="flex flex-1 flex-col">
      {platformFeatures.viewTrending && <TitleViewBeacon titleId={title.id} />}
      {isEligibleForStructuredData && siteUrl && (
        <JsonLd
          data={getBreadcrumbListJsonLd([
            { name: "Home", url: siteUrl },
            { name: "Browse", url: `${siteUrl}/browse` },
            { name: title.title, url: `${siteUrl}/title/${title.slug}` },
          ])}
        />
      )}
      <DevBanner
        show={showDevBanner}
        attribution={
          attributionText || "Data via Jikan / MyAnimeList (development only)"
        }
      />
      <TitleClientView
        title={title}
        currentUser={currentUser}
        initialUserRating={userRating}
        initialLibraryStatus={userLibrary?.status || null}
        initialLibraryProgress={userLibrary?.progress ?? null}
        verdictSummary={verdictSummary}
        initialReviews={initialReviews}
        relatedTitles={related}
        initialUserCollections={userCollections}
        featuredInCollections={featuredCollections}
        initialIsFavorite={initialIsFavorite}
        initialFavoritesCount={initialFavoritesCount}
        titleSocialProof={titleSocialProof}
        reviewsSocialProof={reviewsSocialProof}
        sidebarTop={<FollowedVerdictsCard verdicts={followedVerdicts} />}
        franchise={
          franchiseEntries.length > 1 ? (
            <FranchiseSection entries={franchiseEntries} />
          ) : null
        }
        trustedCriticIds={trustedCriticIds}
        reviewsNotice={
          shield.hiddenCount > 0 ? (
            <SpoilerShieldNotice count={shield.hiddenCount} />
          ) : null
        }
        mainTop={
          interestCard ??
          (episodeStats ? (
            <EpisodeTracker
              titleId={title.id}
              slug={title.slug}
              totalEpisodes={title.episodes ?? null}
              viewerProgress={userLibrary?.progress ?? null}
              stats={episodeStats}
            />
          ) : undefined)
        }
      />
    </div>
  );
}
