"use client";

import * as React from "react";
import { Title } from "@/lib/types";
import { VerdictDistribution } from "@/components/ui/verdict-meter";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { BrandLogo } from "@/components/ui/brand-logo";
import {
  calculateVerdictScore,
  listVerdictsInOrder,
} from "@/lib/verdict-config";

export interface VerdictExportData {
  title: Title;
  distribution: VerdictDistribution;
}

/**
 * 9:16 Story Template (1080 x 1920 px)
 * Rendered with pure design tokens and GeneratedCover (STRICT: NO real poster).
 */
export const StoryExportCard = React.forwardRef<
  HTMLDivElement,
  VerdictExportData
>(({ title, distribution }, ref) => {
  const total =
    (distribution[1] || 0) +
    (distribution[2] || 0) +
    (distribution[3] || 0) +
    (distribution[4] || 0) +
    (distribution[5] || 0) +
    (distribution[6] || 0);
  const safeTotal = total > 0 ? total : 1;

  const weightedScore = calculateVerdictScore(distribution);
  const weightedAvg = weightedScore.toFixed(1);

  const percentages: Record<number, number> = {
    1: Math.round(((distribution[1] || 0) / safeTotal) * 100),
    2: Math.round(((distribution[2] || 0) / safeTotal) * 100),
    3: Math.round(((distribution[3] || 0) / safeTotal) * 100),
    4: Math.round(((distribution[4] || 0) / safeTotal) * 100),
    5: Math.round(((distribution[5] || 0) / safeTotal) * 100),
    6: Math.round(((distribution[6] || 0) / safeTotal) * 100),
  };

  return (
    <div
      ref={ref}
      style={{ width: "1080px", height: "1920px" }}
      className="export-theme bg-background text-text relative flex flex-col justify-between overflow-hidden p-20 font-sans select-none"
    >
      {/* Top Header Wordmark */}
      <div className="border-border relative z-10 flex items-center justify-between border-b pb-8">
        <BrandLogo size="lg" markVariant="dark" />
        <div className="border-border bg-surface-2 export-accent rounded-full border px-6 py-2.5 font-mono text-xl font-bold tracking-wider uppercase">
          Verdict Consensus
        </div>
      </div>

      {/* Center Main Hero & Details */}
      <div className="relative z-10 my-auto flex flex-col items-center space-y-12 text-center">
        {/* Generated Poster Artwork (NEVER remote cover) */}
        <div className="relative h-[680px] w-[460px] overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/10">
          <GeneratedCover
            id={title.id}
            title={title.title}
            type={title.type}
            year={title.year}
            format={title.format}
            size="lg"
            aspectRatio="poster"
            showTypeBadge={true}
            showDetails={false}
            className="h-full w-full object-cover"
          />
        </div>

        {/* Title Information */}
        <div className="max-w-[900px] space-y-4">
          <div className="flex items-center justify-center gap-4">
            <span className="border-border bg-surface-2 text-text-secondary rounded-full border px-4 py-1.5 font-mono text-lg font-bold uppercase">
              {title.type}
            </span>
            <span className="border-border bg-surface-2 text-text-secondary rounded-full border px-4 py-1.5 font-mono text-lg font-bold">
              {title.year}
            </span>
            {title.format && (
              <span className="border-border bg-surface-2 text-text-secondary rounded-full border px-4 py-1.5 font-mono text-lg font-bold">
                {title.format}
              </span>
            )}
          </div>

          <h1 className="font-heading text-text line-clamp-2 text-6xl font-black tracking-tight">
            {title.title}
          </h1>
          {title.nativeTitle && title.nativeTitle !== title.title && (
            <p className="text-muted font-mono text-2xl">{title.nativeTitle}</p>
          )}
        </div>

        {/* Big Verdict Score Display */}
        <div className="border-border bg-surface w-full max-w-[840px] rounded-[var(--radius-card)] border p-8 shadow-2xl">
          <div className="border-border/60 flex items-center justify-between border-b pb-6">
            <div className="text-left">
              <span className="text-muted block font-mono text-lg font-semibold tracking-widest uppercase">
                Community Verdict
              </span>
              <span className="text-text-secondary font-mono text-xl">
                {total.toLocaleString()}{" "}
                {total === 1 ? "total vote" : "total votes"}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-text font-mono text-7xl font-black tabular-nums">
                {weightedAvg}
              </span>
              <span className="text-muted font-mono text-2xl font-bold">
                /10
              </span>
            </div>
          </div>

          {/* Breakdown Pills */}
          <div className="grid grid-cols-3 gap-4 pt-6">
            {listVerdictsInOrder("best").map((opt) => {
              return (
                <div
                  key={opt.level}
                  className="border-border bg-surface-2 flex flex-col items-center rounded-2xl border p-4 text-center"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: opt.colorVar }}
                    />
                    <span className="text-text-secondary text-lg font-semibold">
                      {opt.label}
                    </span>
                  </div>
                  <span className="text-text mt-1 font-mono text-2xl font-black tabular-nums">
                    {percentages[opt.level] ?? 0}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Footer Watermark */}
      <div className="border-border text-muted relative z-10 flex items-center justify-between border-t pt-8">
        <span className="font-mono text-xl font-bold tracking-wider">
          KANON LIGHT
        </span>
        <span className="font-mono text-xl">Discover • Rate • Track</span>
      </div>
    </div>
  );
});
StoryExportCard.displayName = "StoryExportCard";

/**
 * 3:4 Social Post Template (1080 x 1350 px)
 * Rendered with pure design tokens and GeneratedCover (STRICT: NO real poster).
 */
export const PostExportCard = React.forwardRef<
  HTMLDivElement,
  VerdictExportData
>(({ title, distribution }, ref) => {
  const total =
    (distribution[1] || 0) +
    (distribution[2] || 0) +
    (distribution[3] || 0) +
    (distribution[4] || 0) +
    (distribution[5] || 0) +
    (distribution[6] || 0);
  const safeTotal = total > 0 ? total : 1;

  const weightedScore = calculateVerdictScore(distribution);
  const weightedAvg = weightedScore.toFixed(1);

  const percentages: Record<number, number> = {
    1: Math.round(((distribution[1] || 0) / safeTotal) * 100),
    2: Math.round(((distribution[2] || 0) / safeTotal) * 100),
    3: Math.round(((distribution[3] || 0) / safeTotal) * 100),
    4: Math.round(((distribution[4] || 0) / safeTotal) * 100),
    5: Math.round(((distribution[5] || 0) / safeTotal) * 100),
    6: Math.round(((distribution[6] || 0) / safeTotal) * 100),
  };

  return (
    <div
      ref={ref}
      style={{ width: "1080px", height: "1350px" }}
      className="export-theme bg-background text-text relative flex flex-col justify-between overflow-hidden p-16 font-sans select-none"
    >
      {/* Top Header Wordmark */}
      <div className="border-border relative z-10 flex items-center justify-between border-b pb-6">
        <BrandLogo size="lg" markVariant="dark" />
        <div className="border-border bg-surface-2 export-accent rounded-full border px-5 py-2 font-mono text-lg font-bold tracking-wider uppercase">
          Community Verdict
        </div>
      </div>

      {/* Center Layout: Side by Side Poster + Verdict Breakdown */}
      <div className="relative z-10 my-auto grid grid-cols-12 items-center gap-10">
        {/* Left: Generated Poster Cover */}
        <div className="col-span-5 flex justify-center">
          <div className="relative h-[600px] w-[400px] overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/10">
            <GeneratedCover
              id={title.id}
              title={title.title}
              type={title.type}
              year={title.year}
              format={title.format}
              size="lg"
              aspectRatio="poster"
              showTypeBadge={true}
              showDetails={false}
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        {/* Right: Title Metadata + Big Score + Breakdown */}
        <div className="col-span-7 space-y-8">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="border-border bg-surface-2 text-text-secondary rounded-full border px-3 py-1 font-mono text-sm font-bold uppercase">
                {title.type}
              </span>
              <span className="border-border bg-surface-2 text-text-secondary rounded-full border px-3 py-1 font-mono text-sm font-bold">
                {title.year}
              </span>
              {title.format && (
                <span className="border-border bg-surface-2 text-text-secondary rounded-full border px-3 py-1 font-mono text-sm font-bold">
                  {title.format}
                </span>
              )}
            </div>

            <h1 className="font-heading text-text line-clamp-2 text-4xl font-black tracking-tight">
              {title.title}
            </h1>
            {title.nativeTitle && title.nativeTitle !== title.title && (
              <p className="text-muted truncate font-mono text-lg">
                {title.nativeTitle}
              </p>
            )}
          </div>

          {/* Verdict Score Card */}
          <div className="border-border bg-surface space-y-6 rounded-[var(--radius-card)] border p-6 shadow-xl">
            <div className="border-border/60 flex items-center justify-between border-b pb-4">
              <div>
                <span className="text-muted block font-mono text-xs font-semibold tracking-widest uppercase">
                  Consensus Score
                </span>
                <span className="text-text-secondary font-mono text-sm">
                  {total.toLocaleString()} {total === 1 ? "vote" : "votes"}
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-text font-mono text-5xl font-black tabular-nums">
                  {weightedAvg}
                </span>
                <span className="text-muted font-mono text-xl font-bold">
                  /10
                </span>
              </div>
            </div>

            {/* Breakdown Grid */}
            <div className="grid grid-cols-2 gap-3">
              {listVerdictsInOrder("best").map((opt) => {
                return (
                  <div
                    key={opt.level}
                    className="border-border bg-surface-2 flex items-center justify-between rounded-xl border px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: opt.colorVar }}
                      />
                      <span className="text-text-secondary text-xs font-semibold">
                        {opt.label}
                      </span>
                    </div>
                    <span className="text-text font-mono text-base font-bold tabular-nums">
                      {percentages[opt.level] ?? 0}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Footer Watermark */}
      <div className="border-border text-muted relative z-10 flex items-center justify-between border-t pt-6">
        <span className="font-mono text-base font-bold tracking-wider">
          KANON LIGHT
        </span>
        <span className="font-mono text-base">Anime • Manga • Manhwa</span>
      </div>
    </div>
  );
});
PostExportCard.displayName = "PostExportCard";
