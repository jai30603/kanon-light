"use client";

import * as React from "react";
import { Title } from "@/lib/types";
import { VerdictDistribution } from "@/components/ui/verdict-meter";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { BrandLogo } from "@/components/ui/brand-logo";
import { VERDICT_CONFIG, type VerdictLevel } from "@/lib/verdict-config";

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
    (distribution[4] || 0);
  const safeTotal = total > 0 ? total : 1;

  const avgTier =
    (distribution[1] * 1 +
      distribution[2] * 2 +
      distribution[3] * 3 +
      distribution[4] * 4) /
    safeTotal;
  const weightedScore = Math.max(0, Math.min(10, ((avgTier - 1) / 3) * 10));
  const weightedAvg = weightedScore.toFixed(1);

  const percentages = {
    1: Math.round(((distribution[1] || 0) / safeTotal) * 100),
    2: Math.round(((distribution[2] || 0) / safeTotal) * 100),
    3: Math.round(((distribution[3] || 0) / safeTotal) * 100),
    4: Math.round(((distribution[4] || 0) / safeTotal) * 100),
  };

  return (
    <div
      ref={ref}
      style={{ width: "1080px", height: "1920px" }}
      className="relative flex flex-col justify-between overflow-hidden bg-[#08090D] p-20 font-sans text-[#F5F5F5] select-none"
    >
      {/* Background Ambience Gradient */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(255,106,26,0.15),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_80%,rgba(139,92,246,0.1),transparent_70%)]" />

      {/* Top Header Wordmark */}
      <div className="relative z-10 flex items-center justify-between border-b border-[#292D36] pb-8">
        <BrandLogo size="lg" />
        <div className="rounded-full border border-[#292D36] bg-[#101217] px-6 py-2.5 font-mono text-xl font-bold tracking-wider text-[#FF6A1A] uppercase">
          Verdict Consensus
        </div>
      </div>

      {/* Center Main Hero & Details */}
      <div className="relative z-10 my-auto flex flex-col items-center space-y-12 text-center">
        {/* Generated Poster Artwork (NEVER remote cover) */}
        <div className="relative h-[680px] w-[460px] overflow-hidden rounded-[20px] shadow-2xl ring-1 ring-white/10">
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
            <span className="rounded-md border border-[#292D36] bg-[#101217] px-4 py-1.5 font-mono text-lg font-bold text-[#A1A1AA] uppercase">
              {title.type}
            </span>
            <span className="rounded-md border border-[#292D36] bg-[#101217] px-4 py-1.5 font-mono text-lg font-bold text-[#A1A1AA]">
              {title.year}
            </span>
            {title.format && (
              <span className="rounded-md border border-[#292D36] bg-[#101217] px-4 py-1.5 font-mono text-lg font-bold text-[#A1A1AA]">
                {title.format}
              </span>
            )}
          </div>

          <h1 className="font-heading line-clamp-2 text-6xl font-black tracking-tight text-[#F5F5F5]">
            {title.title}
          </h1>
          {title.nativeTitle && title.nativeTitle !== title.title && (
            <p className="font-mono text-2xl text-[#9CA3AF]">
              {title.nativeTitle}
            </p>
          )}
        </div>

        {/* Big Verdict Score Display */}
        <div className="w-full max-w-[840px] rounded-[24px] border border-[#292D36] bg-[#101217]/90 p-8 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-[#292D36]/60 pb-6">
            <div className="text-left">
              <span className="block font-mono text-lg font-semibold tracking-widest text-[#9CA3AF] uppercase">
                Community Verdict
              </span>
              <span className="font-mono text-xl text-[#A1A1AA]">
                {total.toLocaleString()}{" "}
                {total === 1 ? "total vote" : "total votes"}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-7xl font-black text-[#F5F5F5] tabular-nums">
                {weightedAvg}
              </span>
              <span className="font-mono text-2xl font-bold text-[#9CA3AF]">
                /10
              </span>
            </div>
          </div>

          {/* Breakdown Pills */}
          <div className="grid grid-cols-4 gap-4 pt-6">
            {([1, 2, 3, 4] as VerdictLevel[]).map((lvl) => {
              const opt = VERDICT_CONFIG[lvl];
              return (
                <div
                  key={lvl}
                  className="flex flex-col items-center rounded-xl border border-[#292D36] bg-[#15171D] p-4 text-center"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: opt.colorVar }}
                    />
                    <span className="text-lg font-semibold text-[#A1A1AA]">
                      {opt.label}
                    </span>
                  </div>
                  <span className="mt-1 font-mono text-2xl font-black text-[#F5F5F5] tabular-nums">
                    {percentages[lvl]}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Footer Watermark */}
      <div className="relative z-10 flex items-center justify-between border-t border-[#292D36] pt-8 text-[#9CA3AF]">
        <span className="font-mono text-xl">kanon.app</span>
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
    (distribution[4] || 0);
  const safeTotal = total > 0 ? total : 1;

  const avgTier =
    (distribution[1] * 1 +
      distribution[2] * 2 +
      distribution[3] * 3 +
      distribution[4] * 4) /
    safeTotal;
  const weightedScore = Math.max(0, Math.min(10, ((avgTier - 1) / 3) * 10));
  const weightedAvg = weightedScore.toFixed(1);

  const percentages = {
    1: Math.round(((distribution[1] || 0) / safeTotal) * 100),
    2: Math.round(((distribution[2] || 0) / safeTotal) * 100),
    3: Math.round(((distribution[3] || 0) / safeTotal) * 100),
    4: Math.round(((distribution[4] || 0) / safeTotal) * 100),
  };

  return (
    <div
      ref={ref}
      style={{ width: "1080px", height: "1350px" }}
      className="relative flex flex-col justify-between overflow-hidden bg-[#08090D] p-16 font-sans text-[#F5F5F5] select-none"
    >
      {/* Background Ambience Gradient */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,106,26,0.12),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_80%,rgba(139,92,246,0.1),transparent_60%)]" />

      {/* Top Header Wordmark */}
      <div className="relative z-10 flex items-center justify-between border-b border-[#292D36] pb-6">
        <BrandLogo size="lg" />
        <div className="rounded-full border border-[#292D36] bg-[#101217] px-5 py-2 font-mono text-lg font-bold tracking-wider text-[#FF6A1A] uppercase">
          Community Verdict
        </div>
      </div>

      {/* Center Layout: Side by Side Poster + Verdict Breakdown */}
      <div className="relative z-10 my-auto grid grid-cols-12 items-center gap-10">
        {/* Left: Generated Poster Cover */}
        <div className="col-span-5 flex justify-center">
          <div className="relative h-[600px] w-[400px] overflow-hidden rounded-[18px] shadow-2xl ring-1 ring-white/10">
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
              <span className="rounded border border-[#292D36] bg-[#101217] px-3 py-1 font-mono text-sm font-bold text-[#A1A1AA] uppercase">
                {title.type}
              </span>
              <span className="rounded border border-[#292D36] bg-[#101217] px-3 py-1 font-mono text-sm font-bold text-[#A1A1AA]">
                {title.year}
              </span>
              {title.format && (
                <span className="rounded border border-[#292D36] bg-[#101217] px-3 py-1 font-mono text-sm font-bold text-[#A1A1AA]">
                  {title.format}
                </span>
              )}
            </div>

            <h1 className="font-heading line-clamp-2 text-4xl font-black tracking-tight text-[#F5F5F5]">
              {title.title}
            </h1>
            {title.nativeTitle && title.nativeTitle !== title.title && (
              <p className="truncate font-mono text-lg text-[#9CA3AF]">
                {title.nativeTitle}
              </p>
            )}
          </div>

          {/* Verdict Score Card */}
          <div className="space-y-6 rounded-2xl border border-[#292D36] bg-[#101217]/90 p-6 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-[#292D36]/60 pb-4">
              <div>
                <span className="block font-mono text-xs font-semibold tracking-widest text-[#9CA3AF] uppercase">
                  Consensus Score
                </span>
                <span className="font-mono text-sm text-[#A1A1AA]">
                  {total.toLocaleString()} {total === 1 ? "vote" : "votes"}
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-mono text-5xl font-black text-[#F5F5F5] tabular-nums">
                  {weightedAvg}
                </span>
                <span className="font-mono text-xl font-bold text-[#9CA3AF]">
                  /10
                </span>
              </div>
            </div>

            {/* Breakdown Grid */}
            <div className="grid grid-cols-2 gap-3">
              {([1, 2, 3, 4] as VerdictLevel[]).map((lvl) => {
                const opt = VERDICT_CONFIG[lvl];
                return (
                  <div
                    key={lvl}
                    className="flex items-center justify-between rounded-lg border border-[#292D36] bg-[#15171D] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: opt.colorVar }}
                      />
                      <span className="text-xs font-semibold text-[#A1A1AA]">
                        {opt.label}
                      </span>
                    </div>
                    <span className="font-mono text-base font-bold text-[#F5F5F5] tabular-nums">
                      {percentages[lvl]}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Footer Watermark */}
      <div className="relative z-10 flex items-center justify-between border-t border-[#292D36] pt-6 text-[#9CA3AF]">
        <span className="font-mono text-base">kanon.app</span>
        <span className="font-mono text-base">Anime • Manga • Manhwa</span>
      </div>
    </div>
  );
});
PostExportCard.displayName = "PostExportCard";
