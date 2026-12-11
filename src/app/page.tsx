import Link from "next/link";
import type { Metadata } from "next";
import {
  BookOpen,
  Bookmark,
  Layers,
  CalendarRange,
  Film,
  Radio,
  Sparkles,
  TrendingUp,
  Tv,
} from "lucide-react";
import {
  listCatalogRow,
  listMostInterestedRow,
  listStreamingRows,
  getGenres,
  listNewReleaseTrailers,
  listTitlesWithTrailers,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";
import { listNews, type NewsItemDTO } from "@/features/news/queries";
import type { MediaType, Title } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DevBanner } from "@/components/layout/dev-banner";
import { HomeSpotlight } from "@/components/home/home-spotlight";
import { HomeShelf, type HomeShelfTab } from "@/components/home/home-shelf";
import { ComingSoonGrid, NewsCards } from "@/components/home/home-sections";
import { HomeSidebar, platformAnchor } from "@/components/home/home-sidebar";
import { getCachedSeoIndexingSetting } from "@/features/admin/settings-query";
import {
  getSiteUrl,
  isMasterIndexingAllowed,
  buildSeoMetadata,
  DEFAULT_BRAND_TITLE,
  DEFAULT_BRAND_DESCRIPTION,
} from "@/features/seo/rules";
import {
  JsonLd,
  getWebSiteJsonLd,
  getOrganizationJsonLd,
} from "@/features/seo/json-ld";

import { getCurrentUser } from "@/lib/auth/get-user";
import { getInterestStates } from "@/features/interest/queries";
import { getPlatformFeatures } from "@/features/platform/config";
import { awardDailyVisit } from "@/features/economy/hooks";
import {
  getForYou,
  getFreshVerdicts,
  getFriendsWatching,
  getOnboardingState,
} from "@/features/discovery/queries";
import { getHomeUserCounts } from "@/features/profile/queries";
import { PersonalRows } from "@/components/home/personal-rows";

export const revalidate = 0; // Fresh query

/** Signed-in home rows, each behind its platform switch. */
async function loadPersonalRows() {
  const [session, features] = await Promise.all([
    getCurrentUser(),
    getPlatformFeatures(),
  ]);
  const userId = session?.user.id;
  if (!userId) return null;
  if (features.economy && !session.profile?.isSuspended) {
    await awardDailyVisit(userId);
  }
  const [onboarding, forYou, freshVerdicts, friendsWatching] =
    await Promise.all([
      features.onboarding ? getOnboardingState(userId) : null,
      features.forYou ? getForYou(userId, 12) : [],
      features.homeV2 ? getFreshVerdicts(userId, 9) : [],
      features.homeV2 ? getFriendsWatching(userId, 12) : [],
    ]);
  return {
    showWelcome: Boolean(
      onboarding && !onboarding.onboarded && onboarding.ratings < 10
    ),
    welcomeRatings: onboarding?.ratings ?? 0,
    forYou,
    freshVerdicts,
    friendsWatching,
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const setting = await getCachedSeoIndexingSetting();
  const masterIndexingAllowed = isMasterIndexingAllowed({
    appSettingEnabled: setting.value.enabled,
    nodeEnv: process.env.NODE_ENV,
    siteUrl,
  });

  return buildSeoMetadata({
    title: DEFAULT_BRAND_TITLE,
    description: DEFAULT_BRAND_DESCRIPTION,
    pathname: "/",
    isIndexable: true,
    masterIndexingAllowed,
    siteUrl,
  });
}

async function loadHomeTrailers(): Promise<{
  items: Title[];
  isFallback: boolean;
  failed: boolean;
}> {
  try {
    const newReleases = await listNewReleaseTrailers(undefined, 12);
    if (newReleases.length > 0) {
      return { items: newReleases, isFallback: false, failed: false };
    }
    const fallback = await listTitlesWithTrailers({ limit: 12 });
    return { items: fallback.items, isFallback: true, failed: false };
  } catch {
    return { items: [], isFallback: false, failed: true };
  }
}

async function loadHomeNews(): Promise<{
  items: NewsItemDTO[];
  failed: boolean;
}> {
  try {
    const res = await listNews({ sourceFilter: "all", limit: 7 });
    return { items: res.items, failed: false };
  } catch {
    return { items: [], failed: true };
  }
}

const TYPE_TABS: { value: MediaType | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "anime", label: "Anime" },
  { value: "manga", label: "Manga" },
  { value: "manhwa", label: "Manhwa" },
  { value: "novel", label: "Novels" },
];

/** One popular row per media type, further down the page. */
const TYPE_SECTIONS: {
  type: MediaType;
  heading: string;
  description: string;
}[] = [
  {
    type: "anime",
    heading: "Popular anime",
    description: "The anime most people are watching.",
  },
  {
    type: "manga",
    heading: "Popular manga",
    description: "The manga most people are reading.",
  },
  {
    type: "manhwa",
    heading: "Popular manhwa",
    description: "Korean comics and webtoons readers love.",
  },
  {
    type: "novel",
    heading: "Popular novels",
    description: "Light novels and web novels worth a read.",
  },
];

function browseHref(type: MediaType | "all", sort: string): string {
  return type === "all"
    ? `/browse?sort=${sort}`
    : `/browse?type=${type}&sort=${sort}`;
}

/** One catalog row per type tab, loaded in parallel. */
async function loadTypeTabs(
  load: (type: MediaType | undefined) => Promise<Title[]>,
  sort: string
): Promise<HomeShelfTab[]> {
  const rows = await Promise.all(
    TYPE_TABS.map((t) => load(t.value === "all" ? undefined : t.value))
  );
  return TYPE_TABS.map((t, i) => ({
    value: t.value,
    label: t.label,
    items: rows[i],
    href: browseHref(t.value, sort),
  }));
}

async function loadViewer() {
  const session = await getCurrentUser();
  if (!session) return null;
  const counts = await getHomeUserCounts(session.user.id);
  return {
    username: session.profile.username,
    displayName: session.profile.displayName ?? null,
    avatarColor: session.profile.avatarColor,
    counts,
  };
}

export default async function ExplorePage() {
  const showDevBanner = isDevUnpublishedMode();
  const siteUrl = getSiteUrl();
  // Leave out far-future "releases" that are really announcements.
  const thisYear = new Date().getUTCFullYear();
  // Trending follows Kanon Light page views while the switch is on.
  const { viewTrending, interestFire } = await getPlatformFeatures();
  const trendingSort = viewTrending ? "trending" : "popular";

  const [
    streamingRows,
    typeRows,
    genres,
    mostInterested,
    seasonal,
    airing,
    trendingTabs,
    newReleaseTabs,
    comingSoon,
    topPublishing,
    trailersState,
    newsState,
    personal,
    viewer,
  ] = await Promise.all([
    // Every service with at least 6 titles gets a row (up to 8).
    listStreamingRows(8, 12),
    Promise.all(
      TYPE_SECTIONS.map(async (t) => ({
        ...t,
        items: await listCatalogRow({
          type: t.type,
          sort: "popular",
          limit: 12,
        }),
      }))
    ),
    getGenres().catch(() => []),
    listMostInterestedRow(12, interestFire),
    // Spotlight: popular anime airing now that started this year or last,
    // so long runners (One Piece since 1999) don't headline "this season".
    listCatalogRow({
      type: "anime",
      statuses: ["ongoing"],
      minYear: thisYear - 1,
      sort: "popular",
      limit: 5,
    }),
    listCatalogRow({
      type: "anime",
      statuses: ["ongoing"],
      sort: "popular",
      limit: 12,
    }),
    loadTypeTabs(
      // Trending is about titles people can watch or read now: never upcoming.
      (type) =>
        listCatalogRow({
          type,
          sort: trendingSort,
          excludeStatuses: ["upcoming"],
          limit: 12,
        }),
      "popularity"
    ),
    loadTypeTabs(
      (type) =>
        listCatalogRow({
          type,
          excludeStatuses: ["upcoming"],
          maxYear: thisYear,
          sort: "newest",
          limit: 12,
        }),
      "latest"
    ),
    listCatalogRow({ statuses: ["upcoming"], sort: "announced", limit: 5 }),
    listCatalogRow({
      types: ["manga", "manhwa", "novel"],
      statuses: ["ongoing"],
      sort: "popular",
      limit: 6,
    }),
    loadHomeTrailers(),
    loadHomeNews(),
    loadPersonalRows(),
    loadViewer(),
  ]);

  // 🔥 counts for the Just announced cards (and whether the viewer fired).
  const interestStates = interestFire
    ? await getInterestStates(
        comingSoon.map((t) => t.id),
        (await getCurrentUser())?.user.id ?? null
      )
    : null;

  const popularAll = trendingTabs[0]?.items ?? [];
  const [spotlight, spotlightLabel] =
    seasonal.length >= 3
      ? [seasonal, "Season spotlight"]
      : airing.length > 0
        ? [airing.slice(0, 5), "Airing now"]
        : [popularAll.slice(0, 5), "Most popular"];
  const hasTitles = popularAll.length > 0;

  return (
    <div className="animate-fade-up w-full flex-1">
      {siteUrl && (
        <>
          <JsonLd data={getWebSiteJsonLd(siteUrl)} />
          <JsonLd data={getOrganizationJsonLd(siteUrl)} />
        </>
      )}
      <DevBanner
        show={showDevBanner}
        attribution="Data via Jikan / MyAnimeList (development only)"
      />

      {!hasTitles ? (
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <EmptyState
            icon={BookOpen}
            title="The catalog is empty"
            description="No titles have been imported yet. Run the catalog importer, then come back."
            action={
              <Button asChild variant="default" size="sm">
                <Link href="/browse">Browse catalog</Link>
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-8 px-4 pt-4 pb-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-8">
          <div className="min-w-0 space-y-10">
            <h1 className="sr-only">Kanon Light home</h1>
            <HomeSpotlight items={spotlight} label={spotlightLabel} />

            {personal && <PersonalRows {...personal} />}

            <HomeShelf
              id="trending"
              icon={<TrendingUp />}
              heading="Trending now"
              description={
                viewTrending
                  ? "Most viewed, favourited and rated on Kanon Light this week."
                  : "The most popular titles right now."
              }
              tabs={trendingTabs}
              ranked
            />

            {airing.length >= 4 && (
              <HomeShelf
                id="airing"
                icon={<Radio />}
                heading="Airing now"
                description="Anime with new episodes coming out."
                tabs={[
                  {
                    value: "anime",
                    label: "Anime",
                    items: airing,
                    href: "/season",
                  },
                ]}
              />
            )}

            {mostInterested.items.length > 0 && (
              <HomeShelf
                id="most-interested"
                icon={<Bookmark />}
                heading="Most interested this week"
                description={
                  interestFire
                    ? "Upcoming titles with the most fires this week. Tap the fire on Just announced titles to vote."
                    : Object.keys(mostInterested.counts).length > 0
                      ? "What members added to Plan to this week, then the most anticipated upcoming titles."
                      : "The most anticipated upcoming titles. Add titles to Plan to and they show up here."
                }
                tabs={[
                  {
                    value: "all",
                    label: "All",
                    items: mostInterested.items,
                    href: "/browse?sort=popularity",
                    captions: Object.fromEntries(
                      Object.entries(mostInterested.counts).map(([id, n]) => [
                        id,
                        interestFire
                          ? `🔥 ${n.toLocaleString("en-US")}`
                          : `${n.toLocaleString("en-US")} interested`,
                      ])
                    ),
                  },
                ]}
              />
            )}

            <ComingSoonGrid items={comingSoon} interest={interestStates} />

            <HomeShelf
              id="new-releases"
              icon={<CalendarRange />}
              heading="New releases"
              description="Titles that have started releasing, newest first."
              tabs={newReleaseTabs}
            />

            {streamingRows.map((row) => (
              <HomeShelf
                key={row.platform}
                id={platformAnchor(row.platform)}
                icon={<Tv />}
                heading={`Watch on ${row.platform}`}
                description={`${row.total.toLocaleString("en-US")} titles on ${row.platform}, most popular first.`}
                tabs={[
                  {
                    value: "all",
                    label: "All",
                    items: row.items,
                    href: "/browse?type=anime&sort=popularity",
                  },
                ]}
              />
            ))}

            <NewsCards items={newsState.items} />

            {typeRows
              .filter((row) => row.items.length >= 4)
              .map((row) => (
                <HomeShelf
                  key={row.type}
                  id={`popular-${row.type}`}
                  icon={<Layers />}
                  heading={row.heading}
                  description={row.description}
                  tabs={[
                    {
                      value: row.type,
                      label: row.heading,
                      items: row.items,
                      href: browseHref(row.type, "popularity"),
                    },
                  ]}
                />
              ))}

            {trailersState.items.length > 0 && (
              <HomeShelf
                id="trailers"
                icon={<Film />}
                heading={
                  trailersState.isFallback
                    ? "Featured trailers"
                    : "New trailers"
                }
                tabs={[
                  {
                    value: "trailers",
                    label: "Trailers",
                    items: trailersState.items,
                    href: "/kanongram?tab=trailers",
                  },
                ]}
              />
            )}
          </div>

          <div className="min-w-0">
            <HomeSidebar
              viewer={viewer}
              topPublishing={topPublishing}
              news={newsState.items as NewsItemDTO[]}
              genres={genres.slice(0, 14)}
              platforms={streamingRows.map((r) => ({
                name: r.platform,
                total: r.total,
              }))}
            />
            <p className="text-muted mt-4 flex items-center gap-1.5 px-1 text-[11px]">
              <Sparkles aria-hidden="true" className="h-3 w-3" />
              Scores come only from Kanon Light members&apos; verdicts.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
