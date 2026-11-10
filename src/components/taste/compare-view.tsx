"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { VerdictBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { Button } from "@/components/ui/button";
import { CreatePostDialog } from "@/components/feed/create-post-dialog";
import { buildTasteShareText } from "@/features/taste/summary";
import { ArrowLeft, Compass, Sparkles, Share2 } from "lucide-react";
import type {
  TasteCompareData,
  CompareTitleItem,
} from "@/features/taste/compare";
import type { ConfidenceBand } from "@/features/taste/scoring";

export interface TasteCompareViewProps {
  data: TasteCompareData;
}

function formatConfidence(confidence: ConfidenceBand): string {
  switch (confidence) {
    case "early_read":
      return "Early read";
    case "solid":
      return "Solid";
    case "very_solid":
      return "Very solid";
    default:
      return confidence;
  }
}

function buildCompareUrl(
  username: string,
  agreeLimit: number,
  differLimit: number
): string {
  const sp = new URLSearchParams();
  if (agreeLimit > 10) {
    sp.set("agreeLimit", String(agreeLimit));
  }
  if (differLimit > 10) {
    sp.set("differLimit", String(differLimit));
  }
  const qs = sp.toString();
  return qs ? `/taste/compare/${username}?${qs}` : `/taste/compare/${username}`;
}

function CompareTitleRow({
  item,
  viewerLabel,
  targetLabel,
}: {
  item: CompareTitleItem;
  viewerLabel: string;
  targetLabel: string;
}) {
  return (
    <div className="bg-surface-2 border-border hover:border-border/80 flex flex-col justify-between gap-3 rounded-[var(--radius-card)] border p-3.5 transition-colors sm:flex-row sm:items-center">
      {/* Title lockup: Cover + Title name + Metadata (sibling links) */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Link
          href={`/title/${item.slug}`}
          className="focus-visible:ring-ring shrink-0 overflow-hidden rounded-lg focus:outline-none focus-visible:ring-2"
          aria-label={item.title}
        >
          <div className="aspect-[2/3] w-10 sm:w-12">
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
            />
          </div>
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            href={`/title/${item.slug}`}
            className="text-text hover:text-primary focus-visible:ring-ring line-clamp-1 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2"
          >
            {item.title}
          </Link>
          <div className="text-muted flex items-center gap-2 text-xs">
            <span className="capitalize">{item.type}</span>
            {item.year && (
              <>
                <span>•</span>
                <span>{item.year}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Verdict lockup: You vs Target */}
      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <span className="text-muted text-[10px] font-medium tracking-wider uppercase">
            {viewerLabel}
          </span>
          <VerdictBadge verdict={item.viewerVerdict} />
        </div>
        <div className="text-muted/40 font-mono text-xs">vs</div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <span className="text-muted text-[10px] font-medium tracking-wider uppercase">
            {targetLabel}
          </span>
          <VerdictBadge verdict={item.targetVerdict} />
        </div>
      </div>
    </div>
  );
}

export function TasteCompareView({ data }: TasteCompareViewProps) {
  const {
    viewer,
    target,
    sharedCount,
    matchPercent,
    confidence,
    typeBreakdown,
    canViewPerTitleVerdicts,
    agreedTitles,
    differedTitles,
    totalAgreedCount,
    totalDifferedCount,
    agreeLimit,
    differLimit,
    minShared,
    summary,
    summaryEnabled,
    shareEnabled,
  } = data;

  const [isShareDialogOpen, setIsShareDialogOpen] = React.useState(false);
  const isBelowMinimum = sharedCount < minShared || matchPercent === null;

  const canShare =
    shareEnabled &&
    !isBelowMinimum &&
    !target.isPrivate &&
    matchPercent !== null;

  const shareText = React.useMemo(() => {
    if (!canShare || matchPercent === null) return "";
    return buildTasteShareText({
      matchPercent,
      targetUsername: target.username,
      sharedCount,
      summary,
    });
  }, [canShare, matchPercent, target.username, sharedCount, summary]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 sm:space-y-8">
      {/* Top navigation & Share action */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/taste"
          className="text-text-secondary hover:text-text focus-visible:ring-ring inline-flex items-center gap-1.5 rounded-md text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Taste Circle
        </Link>

        {canShare && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsShareDialogOpen(true)}
            className="gap-1.5 text-xs font-semibold"
          >
            <Share2 className="text-primary h-3.5 w-3.5" />
            Share to Kanongram
          </Button>
        )}
      </div>

      {/* Header comparison card */}
      <div className="bg-surface-2 border-border rounded-[var(--radius-card)] border p-6 sm:p-8">
        <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
          {/* Viewer profile lockup */}
          <Link
            href={`/u/${viewer.username}`}
            className="group focus-visible:ring-ring flex items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2"
          >
            <UserAvatar
              avatarColor={viewer.avatarColor}
              name={viewer.displayName || viewer.username}
              username={viewer.username}
              size="lg"
            />
            <div className="text-left">
              <p className="text-text group-hover:text-primary text-base font-semibold transition-colors">
                {viewer.displayName || viewer.username}
              </p>
              <p className="text-muted text-xs">@{viewer.username}</p>
            </div>
          </Link>

          {/* Central match lockup or below-min indicator */}
          <div className="flex flex-col items-center text-center">
            {isBelowMinimum ? (
              <div className="flex flex-col items-center gap-1">
                <span className="text-text-secondary text-sm font-medium">
                  {sharedCount} of {minShared} shared titles
                </span>
                <span className="text-muted text-xs">
                  Not enough shared titles to compute match %
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-primary text-4xl font-bold tabular-nums sm:text-5xl">
                    {matchPercent}%
                  </span>
                  <span className="text-text-secondary text-sm font-medium">
                    match
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {confidence && (
                    <span className="bg-surface border-border/60 text-text-secondary inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium">
                      {formatConfidence(confidence)}
                    </span>
                  )}
                  <span className="text-muted text-xs tabular-nums">
                    {sharedCount} shared title{sharedCount === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Target profile lockup */}
          <Link
            href={`/u/${target.username}`}
            className="group focus-visible:ring-ring flex items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2"
          >
            <div className="text-right">
              <p className="text-text group-hover:text-primary text-base font-semibold transition-colors">
                {target.displayName || target.username}
              </p>
              <p className="text-muted text-xs">@{target.username}</p>
            </div>
            <UserAvatar
              avatarColor={target.avatarColor}
              name={target.displayName || target.username}
              username={target.username}
              size="lg"
            />
          </Link>
        </div>

        {/* Per-type breakdown chips */}
        {!isBelowMinimum && typeBreakdown.length > 0 && (
          <div className="border-border/60 mt-6 flex flex-wrap items-center justify-center gap-2 border-t pt-4">
            <span className="text-muted mr-1 text-xs font-medium">
              By Category:
            </span>
            {typeBreakdown.map((t) => (
              <span
                key={t.type}
                className="bg-surface border-border/60 text-text-secondary inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs"
              >
                <span className="font-medium capitalize">
                  {t.type.charAt(0).toUpperCase() + t.type.slice(1)}
                </span>
                <span className="text-primary font-semibold tabular-nums">
                  {t.matchPercent}%
                </span>
                <span className="text-muted tabular-nums">
                  ({t.sharedCount})
                </span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Shared Taste Summary (only when canViewPerTitleVerdicts, not below minimum, and summaryEnabled) */}
      {summary &&
        canViewPerTitleVerdicts &&
        !isBelowMinimum &&
        summaryEnabled && (
          <div className="bg-surface-2 border-border/80 flex items-center gap-3.5 rounded-[var(--radius-card)] border p-4 sm:p-5">
            <div className="bg-primary/10 text-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <p className="text-text text-sm leading-relaxed font-medium sm:text-base">
              {summary}
            </p>
          </div>
        )}

      {/* Below minimum state: CTA to browse */}
      {isBelowMinimum ? (
        <div className="bg-surface-2 border-border space-y-4 rounded-[var(--radius-card)] border p-8 text-center">
          <div className="bg-primary/10 text-primary mx-auto flex h-12 w-12 items-center justify-center rounded-full">
            <Compass className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-text text-lg font-bold">
              Not enough shared titles yet
            </h2>
            <p className="text-text-secondary mx-auto max-w-md text-sm">
              You and @{target.username} have both rated {sharedCount} title
              {sharedCount === 1 ? "" : "s"}. At least {minShared} shared
              ratings are needed to establish a taste correlation.
            </p>
          </div>
          <div>
            <Button asChild variant="primary" size="default">
              <Link href="/browse">Browse Catalog</Link>
            </Button>
          </div>
        </div>
      ) : (
        /* Per-title lists (only if library rule allows) */
        canViewPerTitleVerdicts && (
          <div className="space-y-8">
            {/* Where you agree */}
            <section className="space-y-3" aria-labelledby="agree-heading">
              <div className="flex items-center justify-between">
                <h2
                  id="agree-heading"
                  className="font-display text-text text-base font-bold sm:text-lg"
                >
                  Where you agree{" "}
                  <span className="text-muted text-sm font-normal tabular-nums">
                    ({totalAgreedCount})
                  </span>
                </h2>
              </div>

              {agreedTitles.length === 0 ? (
                <div className="bg-surface-2 border-border text-muted rounded-[var(--radius-card)] border p-6 text-center text-sm">
                  No agreed titles yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {agreedTitles.map((item) => (
                    <CompareTitleRow
                      key={`agree-${item.id}`}
                      item={item}
                      viewerLabel="You"
                      targetLabel={`@${target.username}`}
                    />
                  ))}

                  {totalAgreedCount > agreeLimit && (
                    <div className="pt-2 text-center">
                      <Button asChild variant="outline" size="sm">
                        <Link
                          href={buildCompareUrl(
                            target.username,
                            Math.min(agreeLimit + 10, 50),
                            differLimit
                          )}
                        >
                          Show more agreed titles
                        </Link>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Where you differ */}
            <section className="space-y-3" aria-labelledby="differ-heading">
              <div className="flex items-center justify-between">
                <h2
                  id="differ-heading"
                  className="font-display text-text text-base font-bold sm:text-lg"
                >
                  Where you differ{" "}
                  <span className="text-muted text-sm font-normal tabular-nums">
                    ({totalDifferedCount})
                  </span>
                </h2>
              </div>

              {differedTitles.length === 0 ? (
                <div className="bg-surface-2 border-border text-muted rounded-[var(--radius-card)] border p-6 text-center text-sm">
                  No differing titles yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {differedTitles.map((item) => (
                    <CompareTitleRow
                      key={`differ-${item.id}`}
                      item={item}
                      viewerLabel="You"
                      targetLabel={`@${target.username}`}
                    />
                  ))}

                  {totalDifferedCount > differLimit && (
                    <div className="pt-2 text-center">
                      <Button asChild variant="outline" size="sm">
                        <Link
                          href={buildCompareUrl(
                            target.username,
                            agreeLimit,
                            Math.min(differLimit + 10, 50)
                          )}
                        >
                          Show more differing titles
                        </Link>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )
      )}

      {/* Share Dialog */}
      {canShare && (
        <CreatePostDialog
          open={isShareDialogOpen}
          onOpenChange={setIsShareDialogOpen}
          initialText={shareText}
          initialMode="text_post"
          currentUserId={viewer.id}
        />
      )}
    </div>
  );
}
