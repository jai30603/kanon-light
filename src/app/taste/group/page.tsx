import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getTasteMatches } from "@/features/taste/queries";
import {
  getTasteGroupData,
  type TasteGroupResult,
  type GroupTitleItem,
} from "@/features/taste/group";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { VerdictBadge, TypeBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { Sparkles, Users, ArrowLeft, AlertCircle } from "lucide-react";
import type { VerdictLevel } from "@/lib/verdict-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Group Taste Circle — Kanon Light",
  description: "Compare verdicts across a group of members.",
  robots: {
    index: false,
    follow: false,
  },
};

interface GroupPageProps {
  searchParams?: Promise<{
    with?: string | string[];
    agreeLimit?: string | string[];
    splitLimit?: string | string[];
  }>;
}

export default async function TasteGroupPage({ searchParams }: GroupPageProps) {
  const session = await getCurrentUser();
  if (!session) {
    redirect("/login?next=/taste/group");
  }

  const resolvedParams = (await searchParams) || {};
  const rawWith = resolvedParams.with;

  const agreeLimit = resolvedParams.agreeLimit
    ? parseInt(
        Array.isArray(resolvedParams.agreeLimit)
          ? resolvedParams.agreeLimit[0]
          : resolvedParams.agreeLimit,
        10
      )
    : 10;

  const splitLimit = resolvedParams.splitLimit
    ? parseInt(
        Array.isArray(resolvedParams.splitLimit)
          ? resolvedParams.splitLimit[0]
          : resolvedParams.splitLimit,
        10
      )
    : 10;

  // If no "with" param provided, show the picker form directly
  const hasWithParam =
    rawWith !== undefined &&
    (Array.isArray(rawWith) ? rawWith.length > 0 : rawWith.trim().length > 0);

  let result: TasteGroupResult;
  if (!hasWithParam) {
    result = {
      status: "invalid_count",
      min: 2,
      max: 4,
      count: 0,
      viewer: {
        id: session.user.id,
        username: session.profile.username,
        displayName: session.profile.displayName,
        avatarColor: session.profile.avatarColor,
      },
    };
  } else {
    result = await getTasteGroupData(session.user.id, rawWith, {
      agreeLimit,
      splitLimit,
      viewerIsAdmin: session.profile.role === "admin",
    });
  }

  // 1. Switched off state
  if (result.status === "off") {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="border-border/40 space-y-2 border-b pb-5">
          <Link
            href="/taste"
            className="text-text-secondary hover:text-text focus-visible:ring-ring inline-flex items-center gap-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Taste Circle
          </Link>
          <div className="flex items-center gap-2.5 pt-1">
            <Users
              className="text-accent-fg h-6 w-6 shrink-0"
              aria-hidden="true"
            />
            <h1 className="font-display text-text text-2xl font-bold tracking-tight sm:text-3xl">
              Group Circles
            </h1>
          </div>
        </header>

        <div className="bg-surface-2 border-border space-y-3 rounded-[var(--radius-card)] border p-6 text-center sm:p-8">
          <h2 className="font-display text-text text-lg font-bold">
            Group Circles are currently disabled
          </h2>
          <p className="text-text-secondary mx-auto max-w-md text-sm">
            Group comparisons are currently turned off. Please check back later.
          </p>
          <div className="pt-2">
            <Button
              asChild
              variant="secondary"
              size="sm"
              className="rounded-full"
            >
              <Link href="/taste">Return to Taste Circle</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Uniform not_found fail-closed response
  if (result.status === "not_found") {
    notFound();
  }

  // 3. Picker View (when with is missing or has invalid count)
  if (result.status === "invalid_count") {
    const matchesRes = await getTasteMatches(session.user.id, { limit: 30 });
    const eligibleMatches =
      matchesRes.status === "ok" ? matchesRes.matches : [];

    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="border-border/40 space-y-2 border-b pb-5">
          <Link
            href="/taste"
            className="text-text-secondary hover:text-text focus-visible:ring-ring inline-flex items-center gap-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Taste Circle
          </Link>
          <div className="flex items-center gap-2.5 pt-1">
            <Users
              className="text-accent-fg h-6 w-6 shrink-0"
              aria-hidden="true"
            />
            <h1 className="font-display text-text text-2xl font-bold tracking-tight sm:text-3xl">
              Compare a Group
            </h1>
          </div>
          <p className="text-text-secondary text-sm">
            Select between {result.min} and {result.max} people from your Taste
            Circle to compare consensus and find what everyone agrees or splits
            on.
          </p>
        </header>

        {hasWithParam && result.count < result.min && (
          <div
            data-testid="group-validation-error"
            className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-400"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Too few members selected</p>
              <p className="text-text-secondary mt-0.5">
                Please select at least {result.min} people to compare a group.
              </p>
            </div>
          </div>
        )}

        {hasWithParam && result.count > result.max && (
          <div
            data-testid="group-validation-error"
            className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-400"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Too many members selected</p>
              <p className="text-text-secondary mt-0.5">
                You can compare at most {result.max} people in a group.
              </p>
            </div>
          </div>
        )}

        {eligibleMatches.length === 0 ? (
          <div className="bg-surface-2 border-border space-y-3 rounded-[var(--radius-card)] border p-6 text-center sm:p-8">
            <p className="text-text text-base font-semibold">
              No eligible matches available
            </p>
            <p className="text-muted mx-auto max-w-md text-xs sm:text-sm">
              You need at least {result.min} taste matches to form a group. Rate
              more titles to discover people who agree with you.
            </p>
            <div className="pt-2">
              <Button
                asChild
                variant="secondary"
                size="sm"
                className="rounded-full"
              >
                <Link href="/browse">Browse Titles</Link>
              </Button>
            </div>
          </div>
        ) : (
          <form
            method="GET"
            action="/taste/group"
            data-testid="group-picker-form"
            className="space-y-6"
          >
            <div className="space-y-3">
              <h2 className="text-text text-sm font-semibold">
                Your Matches ({eligibleMatches.length})
              </h2>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {eligibleMatches.map((m) => (
                  <label
                    key={m.id}
                    className="border-border/60 bg-surface-2 hover:border-primary/50 focus-within:ring-ring flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors focus-within:ring-2"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <input
                        type="checkbox"
                        name="with"
                        value={m.username}
                        className="accent-primary h-4 w-4 rounded"
                      />
                      <UserAvatar
                        avatarColor={m.avatarColor}
                        name={m.displayName || m.username}
                        username={m.username}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-text truncate text-sm font-medium">
                          {m.displayName || m.username}
                        </p>
                        <p className="text-muted truncate text-xs">
                          @{m.username}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="text-accent-fg text-sm font-bold tabular-nums">
                        {m.matchPercent}%
                      </span>
                      <p className="text-muted text-[11px] tabular-nums">
                        {m.sharedCount} shared
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="rounded-full"
              >
                <Link href="/taste">Cancel</Link>
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="rounded-full"
              >
                Compare Group
              </Button>
            </div>
          </form>
        )}
      </div>
    );
  }

  // 4. Group Comparison View (status === "ok")
  const { data } = result;

  const buildGroupMoreUrl = (
    paramName: "agreeLimit" | "splitLimit",
    nextVal: number
  ) => {
    const params = new URLSearchParams();
    const withStr = data.members.map((m) => m.username).join(",");
    params.set("with", withStr);
    if (paramName === "agreeLimit") {
      params.set("agreeLimit", String(nextVal));
      if (data.splitLimit !== 10)
        params.set("splitLimit", String(data.splitLimit));
    } else {
      if (data.agreeLimit !== 10)
        params.set("agreeLimit", String(data.agreeLimit));
      params.set("splitLimit", String(nextVal));
    }
    return `/taste/group?${params.toString()}`;
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header section */}
      <header className="border-border/40 space-y-2 border-b pb-5">
        <Link
          href="/taste/group"
          className="text-text-secondary hover:text-text focus-visible:ring-ring inline-flex items-center gap-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Choose different members
        </Link>
        <div className="flex items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-2.5">
            <Users
              className="text-accent-fg h-6 w-6 shrink-0"
              aria-hidden="true"
            />
            <h1 className="font-display text-text text-2xl font-bold tracking-tight sm:text-3xl">
              Group Circle
            </h1>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-full text-xs"
          >
            <Link href="/taste/group">Change group</Link>
          </Button>
        </div>
        <p className="text-text-secondary text-sm">
          Comparing taste across {data.members.length + 1} people (You and{" "}
          {data.members.map((m) => `@${m.username}`).join(", ")})
        </p>
      </header>

      {/* Member Cards Grid */}
      <section aria-label="Group members" className="space-y-3">
        <h2 className="text-text-secondary text-xs font-semibold tracking-wider uppercase">
          Group Members ({data.members.length + 1})
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Viewer Card */}
          <div className="border-border/60 bg-surface-2 flex items-center gap-3.5 rounded-[var(--radius-card)] border p-4 shadow-xs">
            <UserAvatar
              avatarColor={data.viewer.avatarColor}
              name={data.viewer.displayName || data.viewer.username}
              username={data.viewer.username}
              size="default"
            />
            <div className="min-w-0">
              <span className="bg-primary text-primary-foreground inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase">
                You
              </span>
              <p className="text-text truncate text-sm font-bold">
                {data.viewer.displayName || data.viewer.username}
              </p>
              <p className="text-muted text-xs">@{data.viewer.username}</p>
            </div>
          </div>

          {/* Other Members Cards */}
          {data.members.map((m) => (
            <div
              key={m.id}
              data-testid={`member-card-${m.username}`}
              className="border-border/60 bg-surface-2 flex items-center justify-between gap-3 rounded-[var(--radius-card)] border p-4 shadow-xs"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Link
                  href={`/u/${m.username}`}
                  className="focus-visible:ring-ring shrink-0 rounded-full focus:outline-none focus-visible:ring-2"
                  aria-label={`View @${m.username}'s profile`}
                >
                  <UserAvatar
                    avatarColor={m.avatarColor}
                    name={m.displayName || m.username}
                    username={m.username}
                    size="default"
                  />
                </Link>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 pb-0.5">
                    {m.isTasteTwin && (
                      <span className="bg-primary/15 text-accent-fg inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase">
                        Twin
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/u/${m.username}`}
                    className="text-text hover:text-accent-fg focus-visible:ring-ring block truncate text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2"
                  >
                    {m.displayName || m.username}
                  </Link>
                  <p className="text-muted truncate text-xs">@{m.username}</p>
                </div>
              </div>

              {/* Viewer's match with this member (NEVER member-vs-member) */}
              <div className="shrink-0 text-right">
                <div className="flex items-baseline justify-end gap-1">
                  <span className="text-accent-fg font-display text-base font-bold tabular-nums">
                    {m.matchPercent !== null ? `${m.matchPercent}%` : "—"}
                  </span>
                </div>
                <p className="text-muted text-[11px] tabular-nums">
                  {m.sharedCount} shared with you
                </p>
                <Link
                  href={`/taste/compare/${m.username}`}
                  className="text-accent-fg focus-visible:ring-ring mt-0.5 block text-[11px] font-medium hover:underline focus:outline-none focus-visible:ring-2"
                >
                  1-on-1 Compare
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Group Titles Section */}
      <section aria-label="Group rated titles" className="space-y-6 pt-2">
        {data.totalGroupTitles < 3 ? (
          <div
            data-testid="group-low-titles-state"
            className="bg-surface-2 border-border space-y-3 rounded-[var(--radius-card)] border p-6 text-center sm:p-8"
          >
            <Sparkles className="text-accent-fg mx-auto h-8 w-8" />
            <h3 className="font-display text-text text-base font-bold">
              Not enough titles you all rated yet
            </h3>
            <p className="text-text-secondary mx-auto max-w-md text-xs sm:text-sm">
              You and your group members need at least 3 shared rated titles to
              compare consensus. Rate more titles to discover where you agree
              and differ.
            </p>
            <div className="pt-2">
              <Button
                asChild
                variant="secondary"
                size="sm"
                className="rounded-full"
              >
                <Link href="/browse">Browse Titles</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Everyone Agrees Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-text text-base font-bold">
                  Everyone Agrees ({data.totalAgreedCount})
                </h3>
                <span className="text-muted text-xs">
                  Within 1 verdict tier of each other
                </span>
              </div>

              {data.agreedTitles.length === 0 ? (
                <div className="bg-surface-2 border-border/40 text-muted rounded-[var(--radius-card)] border p-5 text-center text-xs">
                  No titles where everyone&apos;s verdicts agree within 1 tier.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.agreedTitles.map((t) => (
                    <GroupTitleRow key={t.id} titleItem={t} />
                  ))}

                  {data.totalAgreedCount > data.agreedTitles.length && (
                    <div className="pt-2 text-center">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="rounded-full text-xs"
                      >
                        <Link
                          href={buildGroupMoreUrl(
                            "agreeLimit",
                            data.agreeLimit + 10
                          )}
                        >
                          Show more agreed titles (
                          {data.totalAgreedCount - data.agreedTitles.length}{" "}
                          remaining)
                        </Link>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Split Verdicts Section */}
            <div className="space-y-3 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-text text-base font-bold">
                  Split Verdicts ({data.totalSplitCount})
                </h3>
                <span className="text-muted text-xs">
                  At least 2 verdict tiers apart
                </span>
              </div>

              {data.splitTitles.length === 0 ? (
                <div className="bg-surface-2 border-border/40 text-muted rounded-[var(--radius-card)] border p-5 text-center text-xs">
                  No split titles. Your group has strong alignment!
                </div>
              ) : (
                <div className="space-y-3">
                  {data.splitTitles.map((t) => (
                    <GroupTitleRow key={t.id} titleItem={t} />
                  ))}

                  {data.totalSplitCount > data.splitTitles.length && (
                    <div className="pt-2 text-center">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="rounded-full text-xs"
                      >
                        <Link
                          href={buildGroupMoreUrl(
                            "splitLimit",
                            data.splitLimit + 10
                          )}
                        >
                          Show more split titles (
                          {data.totalSplitCount - data.splitTitles.length}{" "}
                          remaining)
                        </Link>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function GroupTitleRow({ titleItem }: { titleItem: GroupTitleItem }) {
  return (
    <div className="border-border/60 bg-surface-2 rounded-[var(--radius-card)] border p-4 shadow-xs transition-colors">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Poster + Title Info (sibling link, no nesting) */}
        <div className="flex items-center gap-3">
          <Link
            href={`/title/${titleItem.slug}`}
            className="focus-visible:ring-ring shrink-0 overflow-hidden rounded-md focus:outline-none focus-visible:ring-2"
          >
            <div className="bg-surface h-16 w-11 shrink-0 overflow-hidden rounded-md">
              <GeneratedCover
                title={titleItem.title}
                type={titleItem.type}
                coverUrl={titleItem.coverImageUrl}
                className="h-full w-full object-cover"
              />
            </div>
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2 pb-0.5">
              <TypeBadge type={titleItem.type} />
              {titleItem.year && (
                <span className="text-muted text-xs tabular-nums">
                  {titleItem.year}
                </span>
              )}
            </div>
            <Link
              href={`/title/${titleItem.slug}`}
              className="text-text hover:text-accent-fg focus-visible:ring-ring block truncate text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 sm:text-base"
            >
              {titleItem.title}
            </Link>
          </div>
        </div>

        {/* Right: Group Verdict Breakdown */}
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {/* Viewer's own verdict */}
          <div className="border-border/40 bg-surface flex items-center gap-1.5 rounded-full border px-2.5 py-1">
            <span className="text-muted text-[11px] font-medium">You:</span>
            <VerdictBadge
              verdict={titleItem.viewerVerdict as VerdictLevel}
              short
            />
          </div>

          {/* Members' verdicts */}
          {titleItem.memberVerdicts.map((mv) => (
            <div
              key={mv.userId}
              className="border-border/40 bg-surface flex items-center gap-1.5 rounded-full border px-2.5 py-1"
            >
              <span className="text-muted text-[11px] font-medium">
                @{mv.username}:
              </span>
              {mv.canView && mv.verdict !== null ? (
                <VerdictBadge verdict={mv.verdict as VerdictLevel} short />
              ) : (
                <span className="text-muted text-[11px] italic">Rated</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
