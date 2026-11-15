import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { FollowButton } from "@/components/profile/follow-button";
import { ChevronRight } from "lucide-react";
import type { TasteMatchItem } from "@/features/taste/queries";
import type { ConfidenceBand } from "@/features/taste/scoring";

export interface TasteMatchRowProps {
  match: TasteMatchItem;
  currentUserId: string;
  isFollowing?: boolean;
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

export function TasteMatchRow({
  match,
  currentUserId,
  isFollowing = false,
}: TasteMatchRowProps) {
  const confidenceLabel = formatConfidence(match.confidence);
  const titlesLabel = `${match.sharedCount} shared title${match.sharedCount === 1 ? "" : "s"}`;

  return (
    <div className="bg-surface-2 border-border hover:border-border/80 flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border p-4 transition-colors sm:flex-row sm:items-center">
      {/* Author and user info link */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Link
          href={`/u/${match.username}`}
          className="group focus-visible:ring-ring flex min-w-0 items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2"
        >
          <UserAvatar
            avatarColor={match.avatarColor}
            name={match.displayName || match.username}
            username={match.username}
            size="default"
          />
          <div className="min-w-0">
            <p className="text-text group-hover:text-accent-fg truncate text-sm font-semibold transition-colors">
              {match.displayName || match.username}
            </p>
            <p className="text-muted truncate text-xs">@{match.username}</p>
          </div>
        </Link>
      </div>

      {/* Match details and follow button */}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap sm:justify-end sm:gap-4">
        {/* Match score & metadata lockup (plain text) */}
        <div className="flex flex-col items-start text-left sm:items-end sm:text-right">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-accent-fg text-lg font-bold tabular-nums sm:text-xl">
              {match.matchPercent}%
            </span>
            <span className="text-text-secondary text-xs font-medium">
              match
            </span>
          </div>
          <span className="text-muted text-xs tabular-nums">{titlesLabel}</span>
        </div>

        {/* Visible Compare text link with chevron icon as a sibling */}
        <Link
          href={`/taste/compare/${match.username}`}
          className="text-accent-fg hover:text-primary-hover focus-visible:ring-ring inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2"
          aria-label={`Compare verdicts with ${match.displayName || match.username}`}
        >
          <span>Compare</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        </Link>

        {/* Confidence and low variety tags */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="bg-surface border-border/60 text-text-secondary inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium">
            {confidenceLabel}
          </span>
          {match.lowVariety && (
            <span className="bg-surface border-border/40 text-muted inline-flex items-center rounded-full border px-2 py-0.5 text-xs">
              Rates mostly one verdict
            </span>
          )}
        </div>

        {/* Sibling follow button */}
        {currentUserId !== match.id && (
          <div className="shrink-0">
            <FollowButton
              targetUserId={match.id}
              targetUsername={match.username}
              isTargetPrivate={false}
              initialIsFollowing={isFollowing}
              initialIsPending={false}
              currentUserId={currentUserId}
              size="sm"
            />
          </div>
        )}
      </div>
    </div>
  );
}
