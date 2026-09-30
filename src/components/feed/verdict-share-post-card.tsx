"use client";

import * as React from "react";
import Link from "next/link";
import { TypeBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { FeedPost } from "@/features/feed/queries";
import { VERDICT_CONFIG, type VerdictLevel } from "@/lib/verdict-config";
import { PostCardShell } from "./post-card-shell";

export interface VerdictSharePostCardProps {
  post: FeedPost;
  currentUserId?: string | null;
}

export function VerdictSharePostCard({ post }: VerdictSharePostCardProps) {
  const verdictShare = post.verdictShare;
  if (!verdictShare) return null;

  const total = verdictShare.totalVotes;
  const safeTotal = total > 0 ? total : 1;

  const percentages = {
    1: Math.round((verdictShare.v1Count / safeTotal) * 100),
    2: Math.round((verdictShare.v2Count / safeTotal) * 100),
    3: Math.round((verdictShare.v3Count / safeTotal) * 100),
    4: Math.round((verdictShare.v4Count / safeTotal) * 100),
  };

  const scoreFormatted = verdictShare.score.toFixed(1);

  return (
    <PostCardShell
      author={post.author}
      createdAt={post.createdAt}
      postType="verdict_share"
      footerExtra={
        <div className="text-muted flex items-center gap-1.5 font-mono text-[11px]">
          <span>Community Verdict</span>
        </div>
      }
      footerCta={{
        label: "Explore Title & Rate",
        href: `/title/${verdictShare.titleSlug}`,
      }}
    >
      <div className="space-y-4">
        {/* Visual Content: Generated Cover + Title Lockup + Verdict Gauge */}
        <div className="flex flex-col items-center">
          <Link
            href={`/title/${verdictShare.titleSlug}`}
            className="group relative block aspect-[2/3] w-36 overflow-hidden rounded-[var(--radius-button)] shadow-xl transition-transform duration-200 hover:scale-[1.03] sm:w-44"
          >
            {/* STRICT RULE: Always render GeneratedCover without coverUrl */}
            <GeneratedCover
              id={verdictShare.titleId}
              title={verdictShare.titleName}
              type={verdictShare.titleType}
              year={verdictShare.titleYear}
              size="md"
              aspectRatio="poster"
              showTypeBadge={false}
              showDetails={false}
              className="h-full w-full object-cover"
            />
          </Link>

          {/* Title Lockup */}
          <div className="mt-3 max-w-md space-y-1 text-center">
            <Link
              href={`/title/${verdictShare.titleSlug}`}
              className="text-text hover:text-primary font-heading block truncate text-base font-bold transition-colors sm:text-lg"
            >
              {verdictShare.titleName}
            </Link>

            <div className="flex items-center justify-center gap-2">
              <TypeBadge type={verdictShare.titleType} size="sm" />
              <span className="text-muted font-mono text-xs">
                {verdictShare.titleYear || "—"}
              </span>
            </div>
          </div>
        </div>

        {/* Compact Verdict Score & Breakdown Card */}
        <div className="border-border/50 bg-surface-2/40 space-y-3 rounded-[var(--radius-button)] border p-3.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-muted block font-mono text-[10px] tracking-wider uppercase">
                Community Score
              </span>
              <div className="flex items-baseline gap-1">
                <span className="font-heading text-text font-mono text-2xl font-black tabular-nums">
                  {scoreFormatted}
                </span>
                <span className="text-muted font-mono text-xs font-semibold">
                  /10
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-text-secondary font-mono text-xs font-medium tabular-nums">
                {total.toLocaleString()}{" "}
                {total === 1 ? "total vote" : "total votes"}
              </span>
            </div>
          </div>

          {/* Breakdown Mini-Bars */}
          <div className="space-y-1.5 pt-1">
            <div className="grid grid-cols-4 gap-1.5 text-xs">
              {([1, 2, 3, 4] as VerdictLevel[]).map((lvl) => {
                const opt = VERDICT_CONFIG[lvl];
                return (
                  <div
                    key={lvl}
                    className="bg-surface border-border/40 flex flex-col items-center rounded-[var(--radius-button)] border p-1 text-center"
                  >
                    <div className="flex items-center gap-1">
                      <div
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: opt.colorVar }}
                      />
                      <span className="text-muted max-w-[50px] truncate text-[10px]">
                        {opt.label}
                      </span>
                    </div>
                    <span className="text-text font-mono text-[11px] font-bold tabular-nums">
                      {percentages[lvl]}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </PostCardShell>
  );
}
