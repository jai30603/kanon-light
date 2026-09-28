import Link from "next/link";
import {
  MOCK_TITLES,
  getTrendingTitles,
  getRecentlyAddedTitles,
  getTopManhwaTitles,
  getMostInterestedThisWeek,
} from "@/lib/mock/data";
import { TitleRow } from "@/components/ui/title-row";
import { TitleCard } from "@/components/ui/title-card";
import { TypeBadge, RatingBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TrendingUp, ArrowRight, Flame, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ExplorePage() {
  const heroTitle = MOCK_TITLES[0]; // Frieren
  const trending = getTrendingTitles();
  const recentlyAdded = getRecentlyAddedTitles();
  const topManhwa = getTopManhwaTitles();
  const mostInterested = getMostInterestedThisWeek();

  return (
    <div className="bg-background w-full flex-1">
      {/* Hero Highlight Banner */}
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
                <span className="border-primary/40 bg-primary/15 text-primary inline-flex items-center gap-1 rounded-[var(--radius-button)] border px-2.5 py-0.5 text-xs font-semibold">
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

      {/* Main Content & Sidebar Grid */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Main Feed: Horizontal Rows */}
          <div className="space-y-10 lg:col-span-8 xl:col-span-9">
            {/* Trending Row */}
            <TitleRow
              title="Trending Now"
              subtitle="Most active community verdicts and discussions"
              items={trending}
              action={
                <Link
                  href="/browse?sort=trending"
                  className="text-primary text-xs font-semibold hover:underline"
                >
                  View All
                </Link>
              }
            />

            {/* Top Manhwa Row */}
            <TitleRow
              title="Top Rated Manhwa"
              subtitle="High-octane webtoons and serialized stories"
              items={topManhwa}
              action={
                <Link
                  href="/browse?type=manhwa"
                  className="text-primary text-xs font-semibold hover:underline"
                >
                  View All
                </Link>
              }
            />

            {/* Recently Added Row */}
            <TitleRow
              title="Recently Added & Updated"
              subtitle="Fresh catalog entries and seasonal premieres"
              items={recentlyAdded}
              action={
                <Link
                  href="/browse?sort=recent"
                  className="text-primary text-xs font-semibold hover:underline"
                >
                  View All
                </Link>
              }
            />
          </div>

          {/* Desktop Sidebar: Ranked "Most Interested This Week" */}
          <aside className="space-y-6 lg:col-span-4 xl:col-span-3">
            <div className="border-border bg-surface space-y-4 rounded-[var(--radius-panel)] border p-5">
              <div className="border-border flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="text-primary h-4 w-4" />
                  <h2 className="font-heading text-text text-sm font-bold">
                    Most Interested
                  </h2>
                </div>
                <span className="text-muted font-mono text-[10px] uppercase">
                  This Week
                </span>
              </div>

              <div className="space-y-3">
                {mostInterested.map((entry) => (
                  <Link
                    key={entry.title.id}
                    href={`/title/${entry.title.slug}`}
                    className="hover:bg-surface-2 group flex items-center gap-3 rounded-[var(--radius-button)] p-1.5 transition-colors focus:outline-none"
                  >
                    <span
                      className={cn(
                        "w-5 text-center font-mono text-xs font-bold",
                        entry.rank === 1
                          ? "text-primary"
                          : entry.rank === 2
                            ? "text-cyan"
                            : entry.rank === 3
                              ? "text-amber"
                              : "text-muted"
                      )}
                    >
                      {entry.rank}
                    </span>

                    <div
                      className={cn(
                        "border-border flex h-12 w-9 shrink-0 items-center justify-center rounded-[4px] border bg-gradient-to-br",
                        entry.title.coverGradient
                      )}
                    >
                      <Sparkles className="text-text-secondary h-3 w-3 opacity-50" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-text group-hover:text-primary truncate text-xs font-semibold transition-colors">
                        {entry.title.title}
                      </h3>
                      <div className="text-muted flex items-center gap-2 text-[10px]">
                        <span>{entry.title.type.toUpperCase()}</span>
                        <span>•</span>
                        <span className="text-success font-mono">
                          {entry.interestDelta}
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
                  <Link href="/browse">Explore Full Rankings</Link>
                </Button>
              </div>
            </div>

            {/* Quick Community Stats Card */}
            <div className="border-border bg-surface-2/60 space-y-2 rounded-[var(--radius-card)] border p-4">
              <h3 className="text-text text-xs font-semibold">
                Kanon Verdict Engine
              </h3>
              <p className="text-text-secondary text-[11px] leading-relaxed">
                4-tier consensus without rating inflation. Rate titles directly
                as Skip, Decent, Recommended, or Masterpiece.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
