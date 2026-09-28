"use client";

import * as React from "react";
import Link from "next/link";
import { UserProfile } from "@/lib/types";
import { UserAvatar } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ReviewCard } from "@/components/ui/review-card";
import { TypeBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { VERDICT_CONFIG, VERDICT_LEVELS } from "@/lib/verdict-config";
import {
  Calendar,
  Tv,
  BookOpen,
  Sparkles,
  MessageSquare,
  Bookmark,
  Settings,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface ProfileClientViewProps {
  profile: UserProfile;
  isOwner?: boolean;
}

export function ProfileClientView({
  profile,
  isOwner,
}: ProfileClientViewProps) {
  const [selectedVerdictFilter, setSelectedVerdictFilter] =
    React.useState<string>("all");

  // Filtered reviews
  const filteredReviews = React.useMemo(() => {
    if (selectedVerdictFilter === "all") return profile.recentReviews;
    const lvl = parseInt(selectedVerdictFilter, 10);
    return profile.recentReviews.filter((r) => r.verdict === lvl);
  }, [profile.recentReviews, selectedVerdictFilter]);

  // Filtered library
  const filteredLibrary = React.useMemo(() => {
    if (selectedVerdictFilter === "all") return profile.libraryItems;
    const lvl = parseInt(selectedVerdictFilter, 10);
    return profile.libraryItems.filter((item) => item.userVerdict === lvl);
  }, [profile.libraryItems, selectedVerdictFilter]);

  const verdictFilterOptions = [
    { value: "all", label: "All" },
    ...VERDICT_LEVELS.map((lvl) => ({
      value: String(lvl),
      label: VERDICT_CONFIG[lvl].label,
      count: profile.verdictCounts[lvl],
    })),
  ];

  return (
    <div className="bg-background w-full flex-1 pb-16">
      {/* Profile Header Banner */}
      <section className="border-border bg-surface/50 border-b px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
            <UserAvatar
              name={profile.displayName}
              initials={profile.initials}
              size="xl"
              className="ring-border shadow-xl ring-2"
            />

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center justify-center gap-2 sm:justify-start">
                    <h1 className="font-heading text-text text-2xl font-black sm:text-3xl">
                      {profile.displayName}
                    </h1>
                    {profile.isPrivate && (
                      <span className="bg-surface-2 border-border text-muted rounded border px-1.5 py-0.5 font-mono text-[10px]">
                        Private
                      </span>
                    )}
                  </div>
                  <span className="text-muted font-mono text-xs">
                    @{profile.username}
                  </span>
                </div>

                <div className="flex items-center gap-3 self-center sm:self-auto">
                  <div className="text-muted inline-flex items-center gap-1.5 font-mono text-xs">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{profile.joinedDate}</span>
                  </div>

                  {isOwner && (
                    <Link href="/settings">
                      <Button variant="secondary" size="sm" className="gap-1.5">
                        <Settings className="h-3.5 w-3.5" />
                        <span>Edit Profile</span>
                      </Button>
                    </Link>
                  )}
                </div>
              </div>

              <p className="text-text-secondary max-w-xl text-xs sm:text-sm">
                {profile.bio}
              </p>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="border-border mt-6 grid grid-cols-2 gap-2.5 border-t pt-6 sm:grid-cols-5">
            <div className="border-border bg-surface flex items-center gap-3 rounded-[var(--radius-card)] border p-3">
              <div className="bg-primary/15 border-primary/30 text-primary flex h-8 w-8 items-center justify-center rounded-[var(--radius-button)] border">
                <Tv className="h-4 w-4" />
              </div>
              <div>
                <div className="text-text font-mono text-base font-bold">
                  {profile.stats.animeWatched}
                </div>
                <div className="text-muted font-mono text-[10px] uppercase">
                  Anime Watched
                </div>
              </div>
            </div>

            <div className="border-border bg-surface flex items-center gap-3 rounded-[var(--radius-card)] border p-3">
              <div className="bg-cyan/15 border-cyan/30 text-cyan flex h-8 w-8 items-center justify-center rounded-[var(--radius-button)] border">
                <BookOpen className="h-4 w-4" />
              </div>
              <div>
                <div className="text-text font-mono text-base font-bold">
                  {profile.stats.mangaRead}
                </div>
                <div className="text-muted font-mono text-[10px] uppercase">
                  Manga Read
                </div>
              </div>
            </div>

            <div className="border-border bg-surface flex items-center gap-3 rounded-[var(--radius-card)] border p-3">
              <div className="bg-amber/15 border-amber/30 text-amber flex h-8 w-8 items-center justify-center rounded-[var(--radius-button)] border">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="text-text font-mono text-base font-bold">
                  {profile.stats.manhwaRead}
                </div>
                <div className="text-muted font-mono text-[10px] uppercase">
                  Manhwa Read
                </div>
              </div>
            </div>

            <div className="border-border bg-surface flex items-center gap-3 rounded-[var(--radius-card)] border p-3">
              <div className="bg-surface-2 border-border text-text flex h-8 w-8 items-center justify-center rounded-[var(--radius-button)] border">
                <MessageSquare className="h-4 w-4" />
              </div>
              <div>
                <div className="text-text font-mono text-base font-bold">
                  {profile.stats.totalReviews}
                </div>
                <div className="text-muted font-mono text-[10px] uppercase">
                  Verdicts Logged
                </div>
              </div>
            </div>

            <div className="border-border bg-surface col-span-2 flex items-center gap-3 rounded-[var(--radius-card)] border p-3 sm:col-span-1">
              <div className="bg-primary/15 border-primary/30 text-primary flex h-8 w-8 items-center justify-center rounded-[var(--radius-button)] border">
                <span className="font-mono text-xs font-extrabold">★</span>
              </div>
              <div>
                <div className="text-primary font-mono text-base font-bold">
                  {profile.stats.meanScore}
                </div>
                <div className="text-muted font-mono text-[10px] uppercase">
                  Mean Score
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Tabs Section */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Sample data notice */}
        <div className="border-border bg-surface text-text-secondary mb-6 flex items-center gap-2 rounded-[var(--radius-card)] border p-3 text-xs">
          <Info className="text-primary h-4 w-4 shrink-0" />
          <span>
            <strong>Phase 2 Note:</strong> User identity, profile metadata, and
            settings are connected. Activity and library tracking below are
            sample data until Phases 4 & 5.
          </span>
        </div>

        <Tabs defaultValue="library" className="space-y-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <TabsList className="h-10">
              <TabsTrigger value="library" className="gap-2 px-4">
                <Bookmark className="h-3.5 w-3.5" />
                Library ({profile.libraryItems.length})
              </TabsTrigger>
              <TabsTrigger value="reviews" className="gap-2 px-4">
                <MessageSquare className="h-3.5 w-3.5" />
                Reviews & Verdicts ({profile.recentReviews.length})
              </TabsTrigger>
            </TabsList>

            {/* Verdict Filter */}
            <div className="flex items-center gap-2">
              <span className="text-muted hidden text-xs md:inline">
                Filter by Verdict:
              </span>
              <SegmentedControl
                options={verdictFilterOptions}
                value={selectedVerdictFilter}
                onChange={setSelectedVerdictFilter}
                size="sm"
              />
            </div>
          </div>

          {/* Library Tab Content */}
          <TabsContent value="library" className="space-y-4">
            {filteredLibrary.length === 0 ? (
              <div className="border-border bg-surface text-muted rounded-[var(--radius-card)] border border-dashed p-12 text-center text-xs">
                No titles in library match this verdict filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredLibrary.map((item) => (
                  <div
                    key={item.title.id}
                    className="border-border bg-surface hover:border-primary/40 group flex items-start gap-3.5 rounded-[var(--radius-card)] border p-3.5 transition-colors"
                  >
                    <Link
                      href={`/title/${item.title.slug}`}
                      className="shrink-0 focus:outline-none"
                    >
                      <div
                        className={cn(
                          "border-border text-muted flex h-20 w-14 items-center justify-center rounded-[var(--radius-button)] border bg-gradient-to-br text-[10px]",
                          item.title.coverGradient
                        )}
                      >
                        <Sparkles className="text-text-secondary group-hover:text-primary h-4 w-4 opacity-60 transition-colors" />
                      </div>
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <TypeBadge type={item.title.type} size="sm" />
                        {item.userVerdict && (
                          <span
                            className={cn(
                              "py-0.2 rounded-[var(--radius-button)] border px-1.5 font-mono text-[10px] font-semibold",
                              VERDICT_CONFIG[item.userVerdict].badgeClass
                            )}
                          >
                            {VERDICT_CONFIG[item.userVerdict].label}
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/title/${item.title.slug}`}
                        className="text-text group-hover:text-primary block truncate text-xs font-semibold transition-colors"
                      >
                        {item.title.title}
                      </Link>

                      <div className="text-muted border-border/40 flex items-center justify-between border-t pt-1 font-mono text-[11px]">
                        <span className="capitalize">
                          {item.status.replace("_", " ")}
                        </span>
                        <span>{item.progress}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Reviews Tab Content */}
          <TabsContent value="reviews" className="space-y-4">
            {filteredReviews.length === 0 ? (
              <div className="border-border bg-surface text-muted rounded-[var(--radius-card)] border border-dashed p-12 text-center text-xs">
                No reviews match this verdict filter.
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredReviews.map((rev) => (
                  <ReviewCard key={rev.id} review={rev} showTitleLink />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
