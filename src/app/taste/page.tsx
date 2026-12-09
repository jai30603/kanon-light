import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  getTasteMatches,
  getUnratedTitlesForViewer,
  type UnratedTitleItem,
} from "@/features/taste/queries";
import { TasteMatchRow } from "@/components/taste/taste-match-row";
import { TasteCircleView } from "@/components/taste/taste-circle-view";
import { CopyInviteButton } from "@/components/taste/copy-invite-button";
import { RatingPicker } from "@/components/taste/rating-picker";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { FollowButton } from "@/components/profile/follow-button";
import { VerdictBadge } from "@/components/ui/badge";
import { Sparkles, Flame, ChevronRight } from "lucide-react";
import {
  getHotTakesForViewer,
  type HotTakeItem,
} from "@/features/taste/hot-takes";
import {
  getCachedTasteCircleConfigSetting,
  getCachedTasteCardConfigSetting,
} from "@/features/admin/settings-query";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import type { MediaType } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Taste Circle — Kanon Light",
  description: "People whose verdicts agree with yours.",
  robots: {
    index: false,
    follow: false,
  },
};

interface TastePageProps {
  searchParams?: Promise<{
    type?: string | string[];
    limit?: string | string[];
    pickerLimit?: string | string[];
    view?: string | string[];
  }>;
}

const TYPE_PILLS: Array<{
  label: string;
  value: string;
  mediaType?: MediaType;
}> = [
  { label: "All", value: "all" },
  { label: "Anime", value: "anime", mediaType: "anime" },
  { label: "Manga", value: "manga", mediaType: "manga" },
  { label: "Manhwa", value: "manhwa", mediaType: "manhwa" },
  { label: "Novels", value: "novels", mediaType: "novel" },
];

function buildTasteFilterUrl(
  typeValue: string,
  currentLimit?: number,
  currentPickerLimit?: number,
  currentView?: string
): string {
  const sp = new URLSearchParams();
  if (typeValue && typeValue !== "all") {
    sp.set("type", typeValue);
  }
  if (currentView === "circle") {
    sp.set("view", "circle");
  }
  if (currentLimit && currentLimit > 30) {
    sp.set("limit", String(currentLimit));
  }
  if (currentPickerLimit && currentPickerLimit > 12) {
    sp.set("pickerLimit", String(currentPickerLimit));
  }
  const qs = sp.toString();
  return qs ? `/taste?${qs}` : "/taste";
}

function buildTasteViewUrl(
  viewValue: "list" | "circle",
  typeValue: string,
  currentLimit?: number
): string {
  const sp = new URLSearchParams();
  if (typeValue && typeValue !== "all") {
    sp.set("type", typeValue);
  }
  if (viewValue === "circle") {
    sp.set("view", "circle");
  }
  if (currentLimit && currentLimit > 30) {
    sp.set("limit", String(currentLimit));
  }
  const qs = sp.toString();
  return qs ? `/taste?${qs}` : "/taste";
}

function buildShowMoreUrl(typeValue: string, nextLimit: number): string {
  const sp = new URLSearchParams();
  if (typeValue && typeValue !== "all") {
    sp.set("type", typeValue);
  }
  sp.set("limit", String(nextLimit));
  return `/taste?${sp.toString()}`;
}

function buildPickerMoreUrl(
  typeValue: string,
  nextPickerLimit: number
): string {
  const sp = new URLSearchParams();
  if (typeValue && typeValue !== "all") {
    sp.set("type", typeValue);
  }
  sp.set("pickerLimit", String(nextPickerLimit));
  return `/taste?${sp.toString()}`;
}

export default async function TastePage({ searchParams }: TastePageProps) {
  const session = await getCurrentUser();

  if (!session?.user) {
    redirect("/login?next=/taste");
  }

  const resolvedParams = (await searchParams) || {};
  const rawType = Array.isArray(resolvedParams.type)
    ? resolvedParams.type[0]
    : resolvedParams.type;
  const rawLimit = Array.isArray(resolvedParams.limit)
    ? resolvedParams.limit[0]
    : resolvedParams.limit;
  const rawPickerLimit = Array.isArray(resolvedParams.pickerLimit)
    ? resolvedParams.pickerLimit[0]
    : resolvedParams.pickerLimit;
  const rawView = Array.isArray(resolvedParams.view)
    ? resolvedParams.view[0]
    : resolvedParams.view;

  const isCircleParam = rawView?.toLowerCase() === "circle";
  const activeTypeValue = rawType?.toLowerCase() || "all";
  const matchedPill = TYPE_PILLS.find((p) => p.value === activeTypeValue);
  const selectedMediaType: MediaType | undefined = matchedPill?.mediaType;

  const parsedLimit = parseInt(rawLimit || "30", 10);
  const currentLimit = Number.isFinite(parsedLimit)
    ? Math.min(100, Math.max(30, parsedLimit))
    : 30;

  const parsedPickerLimit = parseInt(rawPickerLimit || "12", 10);
  const currentPickerLimit = Number.isFinite(parsedPickerLimit)
    ? Math.min(48, Math.max(12, parsedPickerLimit))
    : 12;

  const tasteResult = await getTasteMatches(session.user.id, {
    type: selectedMediaType,
    limit: currentLimit,
  });

  // Query unrated titles for locked state picker
  let unratedTitles: UnratedTitleItem[] = [];
  if (tasteResult.status === "locked") {
    unratedTitles = await getUnratedTitlesForViewer(session.user.id, {
      type: selectedMediaType,
      limit: currentPickerLimit,
    });
  }

  // Query follow status for returned matches
  const followingSet = new Set<string>();
  if (tasteResult.status === "ok" && tasteResult.matches.length > 0) {
    try {
      const matchIds = tasteResult.matches.map((m) => m.id);
      const followRows = await db
        .select({ followingId: schema.follows.followingId })
        .from(schema.follows)
        .where(
          and(
            eq(schema.follows.followerId, session.user.id),
            inArray(schema.follows.followingId, matchIds),
            eq(schema.follows.status, "accepted")
          )
        );
      for (const row of followRows) {
        followingSet.add(row.followingId);
      }
    } catch {
      // Non-critical; defaults to not following
    }
  }

  const tasteTwin =
    tasteResult.status === "ok"
      ? tasteResult.matches.find((m) => m.isTasteTwin)
      : undefined;

  let hotTakes: HotTakeItem[] = [];
  let groupEnabled = false;
  let circleConfigEnabled = false;
  if (tasteResult.status === "ok") {
    hotTakes = await getHotTakesForViewer(session.user.id);
    const configRes = await getCachedTasteCircleConfigSetting();
    groupEnabled =
      configRes.value.enabled && configRes.value.groupEnabled !== false;
    circleConfigEnabled =
      configRes.value.enabled && configRes.value.circleEnabled === true;
  }

  const tasteCardSettingRes = await getCachedTasteCardConfigSetting();
  const tasteCardEnabled = tasteCardSettingRes.value.enabled;

  const canShowCircleSwitch =
    tasteResult.status === "ok" &&
    circleConfigEnabled &&
    tasteResult.matches.length >= 3;

  const activeView: "list" | "circle" =
    canShowCircleSwitch && isCircleParam ? "circle" : "list";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header section */}
      <header className="em-hero-mesh editorial-grid border-border/80 space-y-3 rounded-3xl border p-6 sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <span className="text-accent-fg text-xs font-bold tracking-widest uppercase">
              Compatibility Engine
            </span>
            <div className="flex items-center gap-2.5">
              <Sparkles
                className="text-accent-fg h-6 w-6 shrink-0"
                aria-hidden="true"
              />
              <h1 className="font-heading text-text text-3xl font-black tracking-tight sm:text-4xl">
                Taste Circle
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tasteCardEnabled && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="rounded-full text-xs"
                data-testid="taste-header-card-link"
              >
                <Link href="/card">My Taste Card</Link>
              </Button>
            )}
            {groupEnabled && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="rounded-full text-xs"
              >
                <Link href="/taste/group">Compare a group</Link>
              </Button>
            )}
          </div>
        </div>
        <p className="text-text-secondary text-base">
          People whose verdicts agree with yours
        </p>
        <p className="text-muted text-xs sm:text-sm">
          Match % shows how closely your verdicts agree on titles you both
          rated. It is not a measure of whether you like the same kinds of
          stories.
        </p>
      </header>

      {/* Status: OFF */}
      {tasteResult.status === "off" && (
        <div className="bg-surface-2 border-border space-y-3 rounded-[var(--radius-card)] border p-6 text-center sm:p-8">
          {tasteResult.reason === "opted_out" ? (
            <>
              <h2 className="font-display text-text text-lg font-bold">
                You have turned Taste Circle off
              </h2>
              <p className="text-text-secondary mx-auto max-w-md text-sm">
                Your verdicts are hidden from Taste Circle matching and you will
                not see taste matches. You can re-enable Taste Circle at any
                time in your Settings.
              </p>
              <div className="pt-2">
                <Button
                  asChild
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                >
                  <Link href="/settings?tab=privacy#taste-circle">
                    Go to Settings
                  </Link>
                </Button>
              </div>
            </>
          ) : (
            <>
              <h2 className="font-display text-text text-lg font-bold">
                Taste Circle is currently unavailable
              </h2>
              <p className="text-text-secondary mx-auto max-w-md text-sm">
                The Taste Circle matching engine is temporarily disabled. Check
                back soon.
              </p>
            </>
          )}
        </div>
      )}

      {/* Status: LOCKED */}
      {tasteResult.status === "locked" && (
        <div className="space-y-6">
          <div className="bg-surface-2 border-border space-y-5 rounded-[var(--radius-card)] border p-6 text-center sm:p-8">
            <div className="bg-surface border-border mx-auto flex h-12 w-12 items-center justify-center rounded-full border">
              <Sparkles className="text-accent-fg h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-text text-xl font-bold">
                Rate {Math.max(1, tasteResult.gate - tasteResult.ratedCount)}{" "}
                more{" "}
                {tasteResult.gate - tasteResult.ratedCount === 1
                  ? "title"
                  : "titles"}{" "}
                to open Taste Circle
              </h2>
              <p className="text-text-secondary mx-auto max-w-md text-sm">
                Taste Circle unlocks once you have rated at least{" "}
                {tasteResult.gate} titles.
              </p>
            </div>

            <div className="mx-auto max-w-xs space-y-1.5">
              <div className="text-muted flex justify-between text-xs tabular-nums">
                <span>{tasteResult.ratedCount} rated</span>
                <span>{tasteResult.gate} needed</span>
              </div>
              <div className="bg-surface h-2 w-full overflow-hidden rounded-full">
                <div
                  className="bg-primary h-full transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        0,
                        (tasteResult.ratedCount / tasteResult.gate) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="pt-1">
              <Button
                asChild
                variant="primary"
                size="default"
                className="rounded-full"
              >
                <Link href="/browse">Browse titles</Link>
              </Button>
            </div>
          </div>

          {/* Rating Picker Section */}
          <div className="space-y-4 pt-2">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-text text-base font-bold">
                  Titles to Rate
                </h3>
                <p className="text-text-secondary text-xs">
                  Rate popular titles to open your Taste Circle.
                </p>
              </div>

              {/* Type filter pills for picker */}
              <nav
                aria-label="Filter unrated titles by media type"
                className="flex scrollbar-none items-center gap-2 overflow-x-auto pb-1"
              >
                {TYPE_PILLS.map((pill) => {
                  const isActive = activeTypeValue === pill.value;
                  return (
                    <Link
                      key={pill.value}
                      href={buildTasteFilterUrl(
                        pill.value,
                        currentLimit,
                        currentPickerLimit
                      )}
                      className={`focus-visible:ring-ring rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 sm:text-sm ${
                        isActive
                          ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                          : "bg-surface-2 text-text-secondary hover:text-text hover:bg-surface border-border/40 border"
                      }`}
                      aria-current={isActive ? "page" : undefined}
                    >
                      {pill.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <RatingPicker titles={unratedTitles} />

            {/* Show more titles pagination */}
            {unratedTitles.length >= currentPickerLimit && (
              <div className="pt-2 text-center">
                <Button
                  asChild
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                >
                  <Link
                    href={buildPickerMoreUrl(
                      activeTypeValue,
                      currentPickerLimit + 12
                    )}
                  >
                    Show more titles
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Status: OK */}
      {tasteResult.status === "ok" && (
        <div className="space-y-6">
          {/* Progress bar towards goal */}
          {tasteResult.ratedCount < tasteResult.goal && (
            <div className="bg-surface-2 border-border/60 space-y-2 rounded-[var(--radius-card)] border p-4">
              <div className="text-text-secondary flex items-center justify-between text-xs sm:text-sm">
                <span>
                  <strong className="text-text tabular-nums">
                    {tasteResult.ratedCount}
                  </strong>{" "}
                  of{" "}
                  <strong className="text-text tabular-nums">
                    {tasteResult.goal}
                  </strong>{" "}
                  rated. Rate{" "}
                  <strong className="text-accent-fg tabular-nums">
                    {tasteResult.goal - tasteResult.ratedCount}
                  </strong>{" "}
                  more to improve your chances of finding matches.
                </span>
                <span className="text-muted text-xs tabular-nums">
                  {Math.round(
                    (tasteResult.ratedCount / tasteResult.goal) * 100
                  )}
                  %
                </span>
              </div>
              <div className="bg-surface h-1.5 w-full overflow-hidden rounded-full">
                <div
                  className="bg-primary h-full transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        0,
                        (tasteResult.ratedCount / tasteResult.goal) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Filters & View Switch row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Type filter pills */}
            <nav
              aria-label="Filter taste matches by media type"
              className="flex scrollbar-none items-center gap-2 overflow-x-auto pb-1"
            >
              {TYPE_PILLS.map((pill) => {
                const isActive = activeTypeValue === pill.value;
                return (
                  <Link
                    key={pill.value}
                    href={buildTasteFilterUrl(
                      pill.value,
                      currentLimit,
                      undefined,
                      activeView
                    )}
                    className={`focus-visible:ring-ring rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 sm:text-sm ${
                      isActive
                        ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                        : "bg-surface-2 text-text-secondary hover:text-text hover:bg-surface border-border/40 border"
                    }`}
                    aria-current={isActive ? "page" : undefined}
                  >
                    {pill.label}
                  </Link>
                );
              })}
            </nav>

            {/* List | Circle switch (sibling links, only when circleEnabled & >= 3 matches) */}
            {canShowCircleSwitch && (
              <div
                role="group"
                aria-label="View mode switch"
                data-testid="taste-view-switch"
                className="bg-surface-2 border-border/50 flex shrink-0 items-center gap-1 rounded-full border p-1"
              >
                <Link
                  href={buildTasteViewUrl(
                    "list",
                    activeTypeValue,
                    currentLimit
                  )}
                  data-testid="taste-view-list-link"
                  aria-label="List view"
                  className={`focus-visible:ring-ring rounded-full px-3 py-1 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 ${
                    activeView === "list"
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "text-text-secondary hover:text-text"
                  }`}
                  aria-current={activeView === "list" ? "page" : undefined}
                >
                  List
                </Link>
                <Link
                  href={buildTasteViewUrl(
                    "circle",
                    activeTypeValue,
                    currentLimit
                  )}
                  data-testid="taste-view-circle-link"
                  aria-label="Circle view"
                  className={`focus-visible:ring-ring rounded-full px-3 py-1 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 ${
                    activeView === "circle"
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "text-text-secondary hover:text-text"
                  }`}
                  aria-current={activeView === "circle" ? "page" : undefined}
                >
                  Circle
                </Link>
              </div>
            )}
          </div>

          {/* Rate-more nudge for one-verdict raters */}
          {tasteResult.viewerLowVariety && (
            <p className="text-muted text-xs sm:text-sm">
              Most of your ratings are the same verdict. Rating a few titles
              differently gives better matches.
            </p>
          )}

          {/* Highlighted "Your taste twin" card (only when one qualifies) */}
          {tasteTwin && (
            <div
              data-testid="taste-twin-card"
              className="border-primary/40 bg-surface-2 relative rounded-[var(--radius-card)] border p-5 shadow-xs transition-colors sm:p-6"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                {/* Left: Twin pill + Avatar & User info */}
                <div className="flex items-center gap-3.5">
                  <Link
                    href={`/u/${tasteTwin.username}`}
                    className="focus-visible:ring-ring shrink-0 rounded-full focus:outline-none focus-visible:ring-2"
                    aria-label={`View @${tasteTwin.username}'s profile`}
                  >
                    <UserAvatar
                      avatarColor={tasteTwin.avatarColor}
                      name={tasteTwin.displayName || tasteTwin.username}
                      username={tasteTwin.username}
                      size="lg"
                    />
                  </Link>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 pb-0.5">
                      <span className="bg-primary text-primary-foreground inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase">
                        Your Taste Twin
                      </span>
                    </div>
                    <Link
                      href={`/u/${tasteTwin.username}`}
                      className="text-text hover:text-accent-fg focus-visible:ring-ring block truncate text-base font-bold transition-colors focus:outline-none focus-visible:ring-2"
                    >
                      {tasteTwin.displayName || tasteTwin.username}
                    </Link>
                    <p className="text-muted text-xs">@{tasteTwin.username}</p>
                  </div>
                </div>

                {/* Right: Score lockup + Action buttons (sibling links) */}
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-left sm:text-right">
                    <div className="flex items-baseline gap-1 sm:justify-end">
                      <span className="font-display text-accent-fg text-2xl font-bold tabular-nums sm:text-3xl">
                        {tasteTwin.matchPercent}%
                      </span>
                      <span className="text-text-secondary text-xs font-medium">
                        match
                      </span>
                    </div>
                    <p className="text-muted text-xs tabular-nums">
                      {tasteTwin.sharedCount} shared titles
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/taste/compare/${tasteTwin.username}`}
                      className="text-accent-fg hover:text-primary-hover focus-visible:ring-ring inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2"
                      aria-label={`Compare verdicts with ${tasteTwin.displayName || tasteTwin.username}`}
                    >
                      <span>Compare</span>
                      <ChevronRight className="h-4 w-4 shrink-0" />
                    </Link>
                    <FollowButton
                      targetUserId={tasteTwin.id}
                      targetUsername={tasteTwin.username}
                      isTargetPrivate={false}
                      initialIsFollowing={followingSet.has(tasteTwin.id)}
                      initialIsPending={false}
                      size="sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Your Hot Takes section (up to 5 titles, only if any qualify) */}
          {hotTakes.length > 0 && (
            <section
              data-testid="hot-takes-section"
              className="border-border bg-surface-2 space-y-3 rounded-[var(--radius-card)] border p-5 sm:p-6"
              aria-label="Your hot takes"
            >
              <div className="flex items-center gap-2">
                <Flame className="text-brand-red h-4 w-4" />
                <h3 className="font-display text-text text-base font-bold">
                  Your Hot Takes
                </h3>
              </div>
              <p className="text-muted text-xs">
                Titles where your verdict strongly differed from the community
                consensus.
              </p>

              <div className="space-y-2.5 pt-1">
                {hotTakes.map((take) => (
                  <div
                    key={take.id}
                    className="border-border/70 bg-surface flex flex-col justify-between gap-3 rounded-xl border p-3 sm:flex-row sm:items-center"
                  >
                    {/* Sibling title link */}
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Link
                        href={`/title/${take.slug}`}
                        className="text-text hover:text-accent-fg focus-visible:ring-ring line-clamp-1 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2"
                      >
                        {take.title}
                      </Link>
                      {take.year && (
                        <span className="text-muted text-xs tabular-nums">
                          ({take.year})
                        </span>
                      )}
                    </div>

                    {/* Verdict and Community leans label */}
                    <div className="flex shrink-0 items-center gap-3 sm:gap-4">
                      <div className="flex items-center gap-1.5">
                        <span className="text-muted text-xs">You:</span>
                        <VerdictBadge verdict={take.viewerVerdict} />
                      </div>
                      <span className="text-muted/40 font-mono text-xs">•</span>
                      <span className="border-border/60 bg-surface-2 text-text-secondary rounded-full border px-2.5 py-0.5 text-xs font-medium">
                        Community leans {take.communityVerdictLabel}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Matches presentation: Circle Diagram or List */}
          {tasteResult.matches.length > 0 && (
            <>
              {activeView === "circle" ? (
                <TasteCircleView matches={tasteResult.matches} />
              ) : (
                <div
                  className="space-y-3"
                  role="feed"
                  aria-label="Taste matches"
                >
                  {tasteResult.matches.map((match) => (
                    <TasteMatchRow
                      key={match.id}
                      match={match}
                      currentUserId={session.user.id}
                      isFollowing={followingSet.has(match.id)}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {/* Empty community: fewer than 3 total matches */}
          {tasteResult.total < 3 && (
            <div className="bg-surface-2 border-border space-y-4 rounded-[var(--radius-card)] border p-6 text-center sm:p-8">
              <div className="space-y-1.5">
                <h2 className="font-display text-text text-lg font-bold sm:text-xl">
                  Your circle is still forming
                </h2>
                <p className="text-text-secondary mx-auto max-w-md text-sm">
                  Rate more titles and invite friends who read or watch what you
                  do to discover your closest taste matches.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <CopyInviteButton />
                <Button
                  asChild
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                >
                  <Link href="/browse">Rate titles</Link>
                </Button>
              </div>
            </div>
          )}

          {/* Show more pagination (list view only) */}
          {activeView === "list" &&
            tasteResult.total > tasteResult.matches.length && (
              <div className="pt-2 text-center">
                <Button
                  asChild
                  variant="secondary"
                  size="default"
                  className="rounded-full"
                >
                  <Link
                    href={buildShowMoreUrl(activeTypeValue, currentLimit + 30)}
                  >
                    Show more
                  </Link>
                </Button>
              </div>
            )}
        </div>
      )}
    </div>
  );
}
