import Link from "next/link";
import type { Metadata } from "next";
import {
  listTrending,
  listRecent,
  isDevUnpublishedMode,
} from "@/features/catalog/queries";
import { TitleRow } from "@/components/ui/title-row";
import { TitleCard } from "@/components/ui/title-card";
import { TypeBadge, RatingBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DevBanner } from "@/components/layout/dev-banner";
import { TrendingUp, ArrowRight, Flame, BookOpen } from "lucide-react";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { cn } from "@/lib/utils";
import { getAppSetting } from "@/features/admin/settings-query";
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

export const revalidate = 0; // Fresh query

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const setting = await getAppSetting<{ enabled: boolean }>(
    "seo_indexing_enabled",
    { enabled: false }
  );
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

export default async function ExplorePage() {
  const showDevBanner = isDevUnpublishedMode();
  const siteUrl = getSiteUrl() || "https://kanonlight.com";

  const [trending, recentlyAdded, topManhwa] = await Promise.all([
    listTrending(undefined, 10),
    listRecent(undefined, 10),
    listTrending("manhwa", 10),
  ]);

  const hasTitles = trending.length > 0 || recentlyAdded.length > 0;
  const heroTitle = trending[0] || recentlyAdded[0];

  return (
    <div className="bg-background w-full flex-1">
      <JsonLd data={getWebSiteJsonLd(siteUrl)} />
      <JsonLd data={getOrganizationJsonLd(siteUrl)} />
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
        <>
          {/* Hero Highlight Banner */}
          {heroTitle && (
            <section className="border-border bg-surface/40 relative overflow-hidden border-b">
              <div
                className={cn(
                  "pointer-events-none absolute inset-0 bg-gradient-to-r opacity-60",
                  heroTitle.backdropGradient
                )}
              />
              <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
                <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
                  {/* Hero Details */}
                  <div className="space-y-3.5 md:col-span-8">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="border-accent-fg/40 bg-accent-soft text-accent-fg inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-semibold">
                        <Flame className="h-3.5 w-3.5" />
                        Featured Spotlight
                      </span>
                      <TypeBadge type={heroTitle.type} />
                      <RatingBadge score={heroTitle.score} />
                    </div>

                    <h1 className="font-heading text-text text-3xl font-black tracking-tight sm:text-4xl md:text-5xl">
                      {heroTitle.title}
                    </h1>
                    <p className="text-text-secondary line-clamp-3 max-w-2xl text-xs leading-relaxed sm:text-sm">
                      {heroTitle.synopsis}
                    </p>

                    <div className="flex items-center gap-3 pt-2">
                      <Button asChild variant="default" size="default">
                        <Link href={`/title/${heroTitle.slug}`}>
                          View Details
                          <ArrowRight className="ml-1 h-4 w-4" />
                        </Link>
                      </Button>
                      <Button asChild variant="secondary" size="default">
                        <Link href="/browse">Explore Full Catalog</Link>
                      </Button>
                    </div>
                  </div>

                  {/* Hero Quick Preview Card */}
                  <div className="hidden justify-end md:col-span-4 md:flex">
                    <div className="w-[200px] shadow-2xl">
                      <TitleCard title={heroTitle} />
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Main Content & Sidebar Grid */}
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Main Feed: Horizontal Rows */}
              <div className="space-y-10 lg:col-span-8 xl:col-span-9">
                {/* Trending Row */}
                {trending.length > 0 && (
                  <TitleRow
                    title="Trending Now"
                    subtitle="Most popular canonical releases in catalog"
                    items={trending}
                    action={
                      <Link
                        href="/browse?sort=popularity"
                        className="text-accent-fg text-xs font-semibold hover:underline"
                      >
                        View All
                      </Link>
                    }
                  />
                )}

                {/* Top Manhwa Row */}
                {topManhwa.length > 0 && (
                  <TitleRow
                    title="Top Rated Manhwa"
                    subtitle="High-octane webtoons and serialized stories"
                    items={topManhwa}
                    action={
                      <Link
                        href="/browse?type=manhwa"
                        className="text-accent-fg text-xs font-semibold hover:underline"
                      >
                        View All
                      </Link>
                    }
                  />
                )}

                {/* Recently Added Row */}
                {recentlyAdded.length > 0 && (
                  <TitleRow
                    title="Recently Added & Updated"
                    subtitle="Fresh catalog entries and seasonal premieres"
                    items={recentlyAdded}
                    action={
                      <Link
                        href="/browse?sort=latest"
                        className="text-accent-fg text-xs font-semibold hover:underline"
                      >
                        View All
                      </Link>
                    }
                  />
                )}
              </div>

              {/* Desktop Sidebar: Ranked "Most Interested This Week" */}
              <aside className="space-y-6 lg:col-span-4 xl:col-span-3">
                <div className="border-border bg-surface space-y-4 rounded-[var(--radius-card)] border p-5 shadow-xs">
                  <div className="border-border flex items-center justify-between border-b pb-3">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="text-accent-fg h-4 w-4" />
                      <h2 className="font-heading text-text text-sm font-bold">
                        Top Ranked
                      </h2>
                    </div>
                    <span className="text-muted font-mono text-[10px] uppercase">
                      Catalog
                    </span>
                  </div>

                  <div className="space-y-2">
                    {trending.slice(0, 5).map((item, idx) => (
                      <Link
                        key={item.id}
                        href={`/title/${item.slug}`}
                        className="hover:bg-surface-2 group flex items-center gap-3 rounded-xl p-2 transition-colors focus:outline-none"
                      >
                        <span
                          className={cn(
                            "w-5 text-center font-mono text-xs font-bold",
                            idx === 0
                              ? "text-accent-fg font-black"
                              : "text-muted"
                          )}
                        >
                          {idx + 1}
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
                          className="h-12 w-9 shrink-0 rounded-lg shadow-xs"
                        />

                        <div className="min-w-0 flex-1">
                          <h3 className="text-text group-hover:text-accent-fg truncate text-xs font-semibold transition-colors">
                            {item.title}
                          </h3>
                          <div className="text-muted flex items-center gap-2 text-[10px]">
                            <span>{item.type.toUpperCase()}</span>
                            <span>•</span>
                            <span className="text-text-secondary font-mono">
                              {item.year}
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>

                  <div className="border-border/60 border-t pt-2">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="w-full text-xs"
                    >
                      <Link href="/browse">Explore Full Catalog</Link>
                    </Button>
                  </div>
                </div>

                {/* Quick Community Stats Card */}
                <div className="border-border bg-surface-2/60 space-y-2 rounded-2xl border p-4 shadow-xs">
                  <h3 className="text-text text-xs font-semibold">
                    Kanon Canonical Catalog
                  </h3>
                  <p className="text-text-secondary text-[11px] leading-relaxed">
                    High-integrity canonical database with rights-status
                    tracking and deterministic presentation layers.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
