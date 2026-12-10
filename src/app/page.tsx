import Link from "next/link";
import type { Metadata } from "next";
import {
  listTrending,
  listRecent,
  listNewReleaseTrailers,
  listTitlesWithTrailers,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";
import { listNews, type NewsItemDTO } from "@/features/news/queries";
import type { Title } from "@/lib/types";
import { TitleRow } from "@/components/ui/title-row";
import { TitleCard } from "@/components/ui/title-card";
import { TypeBadge, RatingBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DevBanner } from "@/components/layout/dev-banner";
import { TrendingFormatTabs } from "@/components/home/trending-format-tabs";
import {
  ArrowRight,
  Flame,
  BookOpen,
  Film,
  Newspaper,
  Compass,
  FolderHeart,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { cn, cleanSynopsis } from "@/lib/utils";
import { safeExternalHref } from "@/lib/urls";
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
import { getPlatformFeatures } from "@/features/platform/config";
import { awardDailyVisit } from "@/features/economy/hooks";
import {
  getContinueWatching,
  getForYou,
  getFreshVerdicts,
  getFriendsWatching,
  getOnboardingState,
} from "@/features/discovery/queries";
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
  const [onboarding, continueWatching, forYou, freshVerdicts, friendsWatching] =
    await Promise.all([
      features.onboarding ? getOnboardingState(userId) : null,
      features.homeV2 ? getContinueWatching(userId, 12) : [],
      features.forYou ? getForYou(userId, 12) : [],
      features.homeV2 ? getFreshVerdicts(userId, 9) : [],
      features.homeV2 ? getFriendsWatching(userId, 12) : [],
    ]);
  return {
    showWelcome: Boolean(
      onboarding && !onboarding.onboarded && onboarding.ratings < 10
    ),
    welcomeRatings: onboarding?.ratings ?? 0,
    continueWatching,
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
    const newReleases = await listNewReleaseTrailers(undefined, 4);
    if (newReleases.length > 0) {
      return { items: newReleases, isFallback: false, failed: false };
    }
    const fallback = await listTitlesWithTrailers({ limit: 4 });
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
    const res = await listNews({ sourceFilter: "all", limit: 4 });
    return { items: res.items, failed: false };
  } catch {
    return { items: [], failed: true };
  }
}

function formatNewsDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default async function ExplorePage() {
  const showDevBanner = isDevUnpublishedMode();
  const siteUrl = getSiteUrl();

  const [
    trending,
    trendingAnime,
    trendingManga,
    trendingManhwa,
    trendingNovel,
    recentlyAdded,
    trailersState,
    newsState,
    personal,
  ] = await Promise.all([
    listTrending(undefined, 10),
    listTrending("anime", 10),
    listTrending("manga", 10),
    listTrending("manhwa", 10),
    listTrending("novel", 10),
    listRecent(undefined, 10),
    loadHomeTrailers(),
    loadHomeNews(),
    loadPersonalRows(),
  ]);

  const hasTitles = trending.length > 0 || recentlyAdded.length > 0;
  const heroTitle = trending[0] || recentlyAdded[0];
  const hasTrailersOrNews =
    trailersState.items.length > 0 ||
    newsState.items.length > 0 ||
    trailersState.failed ||
    newsState.failed;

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
            title="Catalog Database Empty"
            description="No publishable catalog titles found in the database. Run the stage A importer to ingest canonical titles."
            action={
              <Button asChild variant="default" size="sm">
                <Link href="/browse">Browse Catalog</Link>
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mx-auto max-w-[1360px] space-y-12 px-4 pt-3 pb-14 sm:px-6 lg:px-8">
          {/* A. Featured Spotlight Stage */}
          {heroTitle && (
            <section className="em-hero-mesh editorial-grid border-glass-border glow-soft relative overflow-hidden rounded-[28px] border">
              <svg
                className="pointer-events-none absolute top-0 right-0 h-full w-full opacity-60 lg:w-3/5"
                viewBox="0 0 600 420"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="395"
                  cy="185"
                  r="135"
                  stroke="var(--accent-fg)"
                  strokeOpacity="0.18"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
                <circle
                  cx="395"
                  cy="185"
                  r="92"
                  stroke="var(--accent-fg)"
                  strokeOpacity="0.32"
                  strokeWidth="1.5"
                />
                <circle
                  cx="395"
                  cy="185"
                  r="54"
                  fill="var(--accent-fg)"
                  fillOpacity="0.06"
                  stroke="var(--accent-fg)"
                  strokeOpacity="0.4"
                  strokeWidth="1"
                />
                <path
                  d="M235 330 L525 65"
                  stroke="var(--accent-fg)"
                  strokeOpacity="0.45"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>

              <div className="relative z-10 flex flex-col justify-between gap-8 p-6 sm:p-10 lg:p-12">
                <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
                  <div className="space-y-4 md:col-span-8">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="bg-gradient-brand animate-gradient-pan text-primary-foreground glow-primary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold tracking-wide uppercase">
                        <Flame className="h-3.5 w-3.5" />
                        Featured Spotlight
                      </span>
                      <TypeBadge type={heroTitle.type} />
                      <RatingBadge score={heroTitle.score} />
                    </div>

                    <h1 className="font-heading text-text animate-fade-up text-3xl leading-[1.05] font-black tracking-tight [animation-delay:80ms] sm:text-5xl lg:text-6xl">
                      {heroTitle.title}
                    </h1>
                    <p className="text-text-secondary line-clamp-3 max-w-xl text-sm leading-relaxed sm:text-base">
                      {cleanSynopsis(heroTitle.synopsis)}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <Button asChild variant="default" size="default">
                        <Link href={`/title/${heroTitle.slug}`}>
                          Open Title &amp; Verdicts
                          <ArrowRight className="ml-1.5 h-4 w-4" />
                        </Link>
                      </Button>
                      <Button asChild variant="secondary" size="default">
                        <Link href="/browse">Explore Full Catalog</Link>
                      </Button>
                    </div>
                  </div>

                  <div className="hidden justify-center md:col-span-4 md:flex">
                    <div className="relative flex h-[340px] w-full max-w-[300px] items-center justify-center">
                      {trending[1] && (
                        <div className="animate-float pointer-events-none absolute top-7 left-0 w-[165px] -rotate-8 opacity-75 [animation-delay:-2s]">
                          <GeneratedCover
                            id={trending[1].id}
                            title={trending[1].title}
                            type={trending[1].type}
                            year={trending[1].year}
                            coverUrl={trending[1].coverImageUrl}
                            size="md"
                            aspectRatio="poster"
                            showTypeBadge={false}
                            showDetails={false}
                            className="rounded-2xl shadow-xl"
                          />
                        </div>
                      )}
                      {trending[2] && (
                        <div className="animate-float pointer-events-none absolute top-6 right-0 w-[165px] rotate-7 opacity-75 [animation-delay:-4s]">
                          <GeneratedCover
                            id={trending[2].id}
                            title={trending[2].title}
                            type={trending[2].type}
                            year={trending[2].year}
                            coverUrl={trending[2].coverImageUrl}
                            size="md"
                            aspectRatio="poster"
                            showTypeBadge={false}
                            showDetails={false}
                            className="rounded-2xl shadow-xl"
                          />
                        </div>
                      )}
                      <div className="animate-float relative z-10 w-[205px] shadow-2xl">
                        <TitleCard title={heroTitle} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Compact 01 / 02 / 03 Quick-Switch Links */}
                {trending.length > 1 && (
                  <div className="border-border/60 grid grid-cols-1 gap-2.5 border-t pt-4 sm:grid-cols-3">
                    {trending.slice(0, 3).map((item, idx) => (
                      <Link
                        key={item.id}
                        href={`/title/${item.slug}`}
                        className={cn(
                          "flex min-h-11 items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 transition-all duration-200",
                          idx === 0
                            ? "border-accent-fg/45 bg-accent-soft"
                            : "border-glass-border bg-glass hover:border-border-hover hover:-translate-y-0.5"
                        )}
                      >
                        <div className="min-w-0">
                          <div
                            className={cn(
                              "font-mono text-[11px] font-semibold",
                              idx === 0 ? "text-accent-fg" : "text-muted"
                            )}
                          >
                            0{idx + 1} · {item.type.toUpperCase()}
                          </div>
                          <div className="text-text truncate text-xs font-bold">
                            {item.title}
                          </div>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 font-mono text-xs font-black tabular-nums",
                            idx === 0 ? "text-accent-fg" : "text-text-secondary"
                          )}
                        >
                          {item.score ? item.score.toFixed(1) : "—"}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {personal && <PersonalRows {...personal} />}

          {/* B. Trending Top 5 */}
          {trending.length > 0 && (
            <section
              aria-labelledby="trending-top-5-heading"
              className="reveal space-y-4"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <span className="text-accent-fg text-xs font-bold tracking-widest uppercase">
                    Catalog Popularity
                  </span>
                  <h2
                    id="trending-top-5-heading"
                    className="font-heading text-text text-2xl font-black tracking-tight"
                  >
                    Trending Top 5
                  </h2>
                </div>
                <Link
                  href="/browse?sort=popularity"
                  className="text-accent-fg inline-flex min-h-11 items-center text-xs font-semibold hover:underline sm:min-h-0"
                >
                  Explore Full Catalog →
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* #01 Leader Card */}
                <Link
                  href={`/title/${trending[0].slug}`}
                  className="halftone-bg border-accent-fg/30 bg-surface hover:border-accent-fg/60 hover:glow-soft group relative flex min-h-[280px] flex-col justify-between overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-0.5 lg:col-span-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="bg-background/80 text-accent-fg rounded-full px-3 py-1 font-mono text-xs font-black">
                      #01 LEADER
                    </span>
                    <RatingBadge score={trending[0].score} />
                  </div>

                  <div className="my-5 flex items-center gap-4">
                    <GeneratedCover
                      id={trending[0].id}
                      title={trending[0].title}
                      type={trending[0].type}
                      year={trending[0].year}
                      coverUrl={trending[0].coverImageUrl}
                      size="sm"
                      aspectRatio="poster"
                      showTypeBadge={false}
                      showDetails={false}
                      className="h-28 w-20 shrink-0 rounded-xl shadow-md"
                    />
                    <div className="min-w-0 space-y-1.5">
                      <div className="text-muted font-mono text-[11px] uppercase">
                        {trending[0].type}
                        {trending[0].year ? ` · ${trending[0].year}` : ""}
                      </div>
                      <h3 className="font-heading text-text group-hover:text-accent-fg text-2xl font-black tracking-tight transition-colors">
                        {trending[0].title}
                      </h3>
                      <p className="text-text-secondary line-clamp-3 text-xs leading-relaxed">
                        {cleanSynopsis(trending[0].synopsis)}
                      </p>
                    </div>
                  </div>

                  <div className="border-border/70 flex items-center justify-between border-t pt-3 text-xs">
                    <span className="text-muted">Top Popularity</span>
                    <span className="text-accent-fg font-semibold">
                      View Verdicts →
                    </span>
                  </div>
                </Link>

                {/* #02 - #05 Ranked List */}
                <div className="border-border bg-surface divide-border/60 flex flex-col justify-between divide-y rounded-3xl border p-5 lg:col-span-7">
                  {trending.slice(1, 5).map((item, idx) => (
                    <Link
                      key={item.id}
                      href={`/title/${item.slug}`}
                      className="hover:bg-surface-2/60 group flex min-h-14 items-center justify-between gap-4 rounded-xl px-2 py-3 transition-colors first:pt-2 last:pb-2 focus:outline-none"
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <span className="text-muted w-6 font-mono text-sm font-black tabular-nums">
                          0{idx + 2}
                        </span>
                        <GeneratedCover
                          id={item.id}
                          title={item.title}
                          type={item.type}
                          year={item.year}
                          coverUrl={item.coverImageUrl}
                          size="xs"
                          aspectRatio="poster"
                          showTypeBadge={false}
                          showDetails={false}
                          className="h-14 w-10 shrink-0 rounded-lg shadow-xs"
                        />
                        <div className="min-w-0">
                          <h3 className="text-text group-hover:text-accent-fg truncate text-sm font-bold transition-colors">
                            {item.title}
                          </h3>
                          <div className="text-muted flex items-center gap-2 text-xs">
                            <span className="uppercase">{item.type}</span>
                            {item.year && (
                              <>
                                <span>•</span>
                                <span className="font-mono">{item.year}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <RatingBadge score={item.score} />
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* C. Trending by Format (Single Tabbed Shelf: All | Anime | Manga | Manhwa | Novel) */}
          <TrendingFormatTabs
            all={trending}
            anime={trendingAnime}
            manga={trendingManga}
            manhwa={trendingManhwa}
            novel={trendingNovel}
          />

          {/* D. Recently Added & Updated (Separate Shelf) */}
          {recentlyAdded.length > 0 && (
            <TitleRow
              title="Recently Added & Updated"
              subtitle="Fresh catalog entries and newly indexed releases"
              items={recentlyAdded}
              action={
                <Link
                  href="/browse?sort=latest"
                  className="text-accent-fg inline-flex min-h-11 items-center text-xs font-semibold hover:underline sm:min-h-0"
                >
                  View All
                </Link>
              }
            />
          )}

          {/* E. Latest News & New Trailers */}
          {hasTrailersOrNews && (
            <section
              aria-label="Latest News and New Trailers"
              className="grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              {/* New Trailers */}
              <div className="border-border bg-surface flex flex-col justify-between space-y-4 rounded-3xl border p-6 lg:col-span-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Film className="text-accent-fg h-4 w-4 shrink-0" />
                    <h2 className="font-heading text-text text-lg font-bold tracking-tight">
                      {trailersState.isFallback
                        ? "Featured Trailers"
                        : "New Trailers"}
                    </h2>
                  </div>
                  <Link
                    href="/kanongram?tab=trailers"
                    className="text-accent-fg inline-flex min-h-11 items-center text-xs font-semibold hover:underline sm:min-h-0"
                  >
                    All Trailers →
                  </Link>
                </div>

                {trailersState.failed ? (
                  <EmptyState
                    variant="compact"
                    icon={AlertTriangle}
                    title="Trailers temporarily unavailable"
                    description="Catalog titles are unaffected. Try the Trailers hub in a moment."
                  />
                ) : trailersState.items.length === 0 ? (
                  <EmptyState
                    variant="compact"
                    icon={Film}
                    title="No trailers available yet"
                    description="Check the Trailers hub for upcoming video additions."
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {trailersState.items.map((item) => (
                      <Link
                        key={item.id}
                        href={`/title/${item.slug}`}
                        className="border-border/70 bg-surface-2/60 hover:border-accent-fg/40 group flex min-h-14 items-center gap-3 rounded-2xl border p-3 transition-colors"
                      >
                        <GeneratedCover
                          id={item.id}
                          title={item.title}
                          type={item.type}
                          year={item.year}
                          coverUrl={item.coverImageUrl}
                          size="xs"
                          aspectRatio="poster"
                          showTypeBadge={false}
                          showDetails={false}
                          className="h-16 w-11 shrink-0 rounded-lg"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="text-text group-hover:text-accent-fg line-clamp-2 text-xs leading-snug font-bold transition-colors">
                            {item.title}
                          </h3>
                          <div className="text-muted font-mono text-[11px] uppercase">
                            {item.type}
                            {item.year ? ` · ${item.year}` : ""}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Latest News */}
              <div className="border-border bg-surface flex flex-col justify-between space-y-4 rounded-3xl border p-6 lg:col-span-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Newspaper className="text-accent-fg h-4 w-4 shrink-0" />
                    <h2 className="font-heading text-text text-lg font-bold tracking-tight">
                      Latest News
                    </h2>
                  </div>
                  <Link
                    href="/kanongram?tab=news"
                    className="text-accent-fg inline-flex min-h-11 items-center text-xs font-semibold hover:underline sm:min-h-0"
                  >
                    All News →
                  </Link>
                </div>

                {newsState.failed ? (
                  <EmptyState
                    variant="compact"
                    icon={AlertTriangle}
                    title="News feed temporarily unavailable"
                    description="Community news could not be loaded right now."
                  />
                ) : newsState.items.length === 0 ? (
                  <EmptyState
                    variant="compact"
                    icon={Newspaper}
                    title="No published news yet"
                    description="Approved community and industry updates will appear here."
                  />
                ) : (
                  <div className="divide-border/60 divide-y">
                    {newsState.items.map((item) => {
                      const externalHref = safeExternalHref(item.sourceUrl);
                      const dateLabel = formatNewsDate(item.publishedAt);

                      return externalHref ? (
                        <a
                          key={item.id}
                          href={externalHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex min-h-12 items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="text-accent-fg font-semibold">
                                {item.sourceName}
                              </span>
                              {dateLabel && (
                                <>
                                  <span className="text-muted">•</span>
                                  <span className="text-muted font-mono">
                                    {dateLabel}
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="text-text group-hover:text-accent-fg line-clamp-2 text-sm leading-snug font-bold transition-colors">
                              {item.headline}
                            </h3>
                          </div>
                          <ExternalLink className="text-muted group-hover:text-accent-fg mt-1 h-3.5 w-3.5 shrink-0 transition-colors" />
                        </a>
                      ) : (
                        <Link
                          key={item.id}
                          href="/kanongram?tab=news"
                          className="group flex min-h-12 items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="text-accent-fg font-semibold">
                                {item.sourceName}
                              </span>
                              {dateLabel && (
                                <>
                                  <span className="text-muted">•</span>
                                  <span className="text-muted font-mono">
                                    {dateLabel}
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="text-text group-hover:text-accent-fg line-clamp-2 text-sm leading-snug font-bold transition-colors">
                              {item.headline}
                            </h3>
                          </div>
                          <ArrowRight className="text-muted group-hover:text-accent-fg mt-1 h-3.5 w-3.5 shrink-0 transition-colors" />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* F. Editorial Discovery Pathways */}
          <section
            aria-label="Discovery Pathways"
            className="grid grid-cols-1 gap-5 md:grid-cols-2"
          >
            <Link
              href="/browse"
              className="border-border bg-surface hover:border-accent-fg/40 group flex items-center justify-between gap-4 rounded-3xl border p-6 transition-colors"
            >
              <div className="flex items-start gap-4">
                <div className="bg-surface-2 border-border text-accent-fg flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border">
                  <Compass className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-heading text-text group-hover:text-accent-fg text-base font-bold transition-colors">
                    Browse Full Catalog
                  </h2>
                  <p className="text-text-secondary text-xs leading-relaxed">
                    Filter anime, manga, manhwa, and novels by genre, format,
                    and popularity.
                  </p>
                </div>
              </div>
              <ArrowRight className="text-muted group-hover:text-accent-fg h-4 w-4 shrink-0 transition-colors" />
            </Link>

            <Link
              href="/collections"
              className="border-border bg-surface hover:border-accent-fg/40 group flex items-center justify-between gap-4 rounded-3xl border p-6 transition-colors"
            >
              <div className="flex items-start gap-4">
                <div className="bg-surface-2 border-border text-accent-fg flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border">
                  <FolderHeart className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-heading text-text group-hover:text-accent-fg text-base font-bold transition-colors">
                    Explore Community Collections
                  </h2>
                  <p className="text-text-secondary text-xs leading-relaxed">
                    Discover curated watchlists, themed rankings, and member
                    picks.
                  </p>
                </div>
              </div>
              <ArrowRight className="text-muted group-hover:text-accent-fg h-4 w-4 shrink-0 transition-colors" />
            </Link>
          </section>
        </div>
      )}
    </div>
  );
}
