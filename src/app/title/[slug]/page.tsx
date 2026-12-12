import {
  getProfileExtras,
  getTrustedCriticIds,
} from "@/features/platform/extras";
import { applySpoilerShield } from "@/features/platform/spoiler-shield";
import { SpoilerShieldNotice } from "@/components/platform/spoiler-shield-notice";
import {
  getPlatformFeatures,
  isPlatformFeatureOn,
} from "@/features/platform/config";
import { getInviteTarget } from "@/features/invites/queries";
import { SharedByBanner, parseSharedBy } from "./shared-by-banner";
import { TitleViewBeacon } from "@/components/catalog/title-view-beacon";
import { getEpisodeStats } from "@/features/season/queries";
import { EpisodeTracker } from "@/components/season/episode-tracker";
import { getFollowedVerdicts } from "@/features/discovery/queries";
import { FollowedVerdictsCard } from "@/components/discovery/followed-verdicts-card";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getTitleBySlug,
  getRecommendations,
  getTrendingRank,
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
import { TitleRow } from "@/components/ui/title-row";
import { SocialProofBadge } from "@/components/social/social-proof-badge";
import { cleanSynopsis } from "@/lib/utils";
import { summaryToCounts } from "./title-community-data";
import { TitleHero } from "./title-hero";
import { TitleHeroActions } from "./title-hero-actions";
import { TitleSectionNav, type TitleSection } from "./title-section-nav";
import { TitleStory } from "./title-story";
import { TitleCommunity } from "./title-community";
import { TitleSidebar } from "./title-sidebar";
import { getHeroMeta } from "./hero-facts";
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
    from?: string | string[];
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
  if (!raw.isPublishable && !isDevUnpublishedMode()) {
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

  const metadata = buildSeoMetadata({
    title: `${title.title} (${typeLabel}) — Kanon Light`,
    description,
    pathname: `/title/${title.slug}`,
    isIndexable,
    masterIndexingAllowed,
    siteUrl,
  });
  if (!(await isPlatformFeatureOn("sharePreviews"))) return metadata;

  // Pasted links show a drawn card for this title instead of the brand image.
  const image = {
    url: `/title/${title.slug}/share-image`,
    width: 1200,
    height: 630,
    alt: `${title.title} on Kanon Light`,
  };
  return {
    ...metadata,
    openGraph: { ...metadata.openGraph, images: [image] },
    twitter: { ...metadata.twitter, images: [image] },
  };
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

  const viewerId = session?.user.id ?? null;
  const [
    userRating,
    userLibrary,
    verdictSummary,
    reviewsResult,
    userCollections,
    featuredCollections,
    initialIsFavorite,
    initialFavoritesCount,
    titleSocialProofMap,
    platformFeatures,
  ] = await Promise.all([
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
    getPlatformFeatures(),
  ]);

  const titleSocialProof = titleSocialProofMap[title.id] || null;
  const meta = getHeroMeta(title);
  const isUpcoming = !meta.isReleased;
  const sharedByName = parseSharedBy(resolvedSearchParams.from);
  // Episodes: anime that is airing or finished, never upcoming announcements.
  const showEpisodes =
    platformFeatures.checkins && title.type === "anime" && !isUpcoming;

  const [
    episodeStats,
    franchiseEntries,
    trendingRank,
    followedVerdicts,
    viewerExtras,
    interestStates,
    recommendationPool,
    sharedBy,
  ] = await Promise.all([
    showEpisodes ? getEpisodeStats(title.id, viewerId) : Promise.resolve(null),
    platformFeatures.franchise ? getFranchise(title.id) : Promise.resolve([]),
    platformFeatures.viewTrending && !isUpcoming
      ? getTrendingRank(title.id, title.type)
      : Promise.resolve(null),
    platformFeatures.titleSocial && viewerId
      ? getFollowedVerdicts(viewerId, title.id)
      : Promise.resolve([]),
    platformFeatures.spoilerShield
      ? getProfileExtras(session?.user.id)
      : Promise.resolve(null),
    platformFeatures.interestFire && isUpcoming
      ? getInterestStates([title.id], viewerId)
      : Promise.resolve(null),
    getRecommendations(title.id, { limit: 24 }),
    platformFeatures.invites && sharedByName
      ? getInviteTarget(sharedByName)
      : Promise.resolve(null),
  ]);

  const showSharedBy = sharedBy !== null && sharedBy.id !== viewerId;

  // The franchise has its own row, so leave its titles out of "More like this".
  const franchiseIds = new Set(franchiseEntries.map((e) => e.title.id));
  const recommendations = recommendationPool
    .filter((t) => !franchiseIds.has(t.id))
    .slice(0, 12);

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

  const shield = applySpoilerShield(initialReviews, {
    shieldOn: Boolean(viewerExtras?.spoilerShield),
    viewerId,
    viewerStatus: userLibrary?.status ?? null,
    keepId: targetReviewId,
  });
  initialReviews = shield.visible;
  const [trustedCriticIds, reviewsSocialProof] = await Promise.all([
    platformFeatures.trustedCritics
      ? getTrustedCriticIds(initialReviews.map((r) => r.userId))
      : Promise.resolve([]),
    getBatchSocialProof({
      surface: "review_likes",
      targetIds: initialReviews.map((r) => r.id),
      viewerId: session?.user.id,
      verb: "Liked",
    }),
  ]);

  const siteUrl = getSiteUrl();
  const hasDeepLink = hasDeepLinkParams(resolvedSearchParams);
  const isEligibleForStructuredData =
    Boolean(siteUrl) && result.raw.isPublishable && !hasDeepLink;

  const counts = summaryToCounts(verdictSummary);
  const ownReview = currentUser
    ? initialReviews.find((r) => r.username === currentUser.username)
    : undefined;
  const synopsis = cleanSynopsis(title.synopsis);
  const showFranchise = franchiseEntries.length > 1;
  const sections: TitleSection[] = [
    { id: "overview", label: "Overview" },
    ...(episodeStats ? [{ id: "episodes", label: "Episodes" }] : []),
    ...(isUpcoming ? [] : [{ id: "verdict", label: "Verdict" }]),
    { id: "reviews", label: "Reviews", count: initialReviews.length },
    ...(showFranchise
      ? [
          {
            id: "franchise",
            label: "Franchise",
            count: franchiseEntries.length,
          },
        ]
      : []),
    { id: "details", label: "Details" },
  ];

  return (
    <div className="animate-fade-up flex flex-1 flex-col pb-16">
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

      <TitleHero
        title={title}
        counts={counts}
        showCoverBackdrop={platformFeatures.realCovers}
        trendingRank={trendingRank}
        studioLinks={
          platformFeatures.studioPages ? (title.studioLinks ?? []) : []
        }
        actions={
          <TitleHeroActions
            title={title}
            currentUser={currentUser}
            initialLibraryStatus={userLibrary?.status || null}
            initialIsFavorite={initialIsFavorite}
            initialFavoritesCount={initialFavoritesCount}
            collections={userCollections}
            distribution={counts}
            userVerdict={userRating}
            canRate={!isUpcoming}
            myReview={
              ownReview
                ? { content: ownReview.content, isSpoiler: ownReview.isSpoiler }
                : null
            }
          />
        }
        footer={
          titleSocialProof || showSharedBy ? (
            <div className="flex flex-wrap items-center gap-3">
              {showSharedBy && sharedBy && (
                <SharedByBanner
                  username={sharedBy.username}
                  displayName={sharedBy.displayName}
                  avatarColor={sharedBy.avatarColor}
                />
              )}
              {titleSocialProof && (
                <SocialProofBadge proof={titleSocialProof} verb="Favorited" />
              )}
            </div>
          ) : null
        }
      />
      <TitleSectionNav sections={sections} />

      <div className="mx-auto grid w-full max-w-7xl grid-cols-12 gap-8 px-6 py-8">
        <div className="col-span-8 min-w-0 space-y-8">
          {interestStates && (
            <section
              aria-label="Interest"
              className="border-border bg-surface flex items-center justify-between gap-3 rounded-[var(--radius-card)] border p-4"
            >
              <p className="text-text-secondary text-sm">
                Not out yet. Tap the fire if you&apos;re interested; the most
                fired titles show on the home page.
              </p>
              <FireButton
                variant="pill"
                titleId={title.id}
                titleName={title.title}
                initialTotal={interestStates[title.id]?.total ?? 0}
                initialMine={interestStates[title.id]?.mine ?? false}
              />
            </section>
          )}

          <section
            id="overview"
            aria-labelledby="story-heading"
            className="scroll-mt-32"
          >
            <h2
              id="story-heading"
              className="font-heading text-text mb-2 text-lg font-bold"
            >
              Story
            </h2>
            {synopsis ? (
              <TitleStory text={synopsis} />
            ) : (
              <p className="text-text-secondary text-sm">No synopsis yet.</p>
            )}
          </section>

          {episodeStats && (
            <EpisodeTracker
              titleId={title.id}
              slug={title.slug}
              totalEpisodes={title.episodes ?? null}
              viewerProgress={userLibrary?.progress ?? null}
              stats={episodeStats}
            />
          )}

          <TitleCommunity
            title={title}
            currentUser={currentUser}
            summary={verdictSummary}
            initialUserVerdict={userRating}
            initialReviews={initialReviews}
            reviewsSocialProof={reviewsSocialProof}
            trustedCriticIds={trustedCriticIds}
            pinnedReviewId={targetReviewId}
            canRate={!isUpcoming}
            reviewsNotice={
              shield.hiddenCount > 0 ? (
                <SpoilerShieldNotice count={shield.hiddenCount} />
              ) : null
            }
          />
        </div>

        <div className="col-span-4">
          <TitleSidebar
            title={title}
            studioLinks={
              platformFeatures.studioPages ? (title.studioLinks ?? []) : []
            }
            collections={featuredCollections}
            top={<FollowedVerdictsCard verdicts={followedVerdicts} />}
          />
        </div>

        {showFranchise && (
          <div id="franchise" className="col-span-12 scroll-mt-32">
            <FranchiseSection entries={franchiseEntries} />
          </div>
        )}

        {recommendations.length > 0 && (
          <div className="col-span-12">
            <TitleRow
              title="More like this"
              subtitle="Shares the most genres, ranked by members' verdicts"
              items={recommendations}
            />
          </div>
        )}
      </div>
    </div>
  );
}
