"use client";

import * as React from "react";
import type { TasteCardData } from "./queries";
import { getTasteTitle } from "./taste-title";
import {
  TASTE_CARD_THEMES,
  TASTE_CARD_SIZES,
  type TasteCardThemeKey,
  type TasteCardSizeKey,
} from "./themes";
import { Sparkles } from "lucide-react";
import { BadgeIcon } from "@/components/badges/badge-icon";
import { VERDICT_CONFIG, type VerdictLevel } from "@/lib/verdict-config";
import { getProductionHost } from "@/features/seo/rules";

export interface TasteCardSwitches {
  showHeader: boolean;
  showTasteTitle: boolean;
  showTopPicks: boolean;
  showGenres: boolean;
  showBadges?: boolean;
  showVerdicts: boolean;
  showStats: boolean;
  showTasteCircle: boolean;
  showCredit: boolean;
}

export interface TasteCardProps {
  data: TasteCardData;
  theme?: TasteCardThemeKey;
  size?: TasteCardSizeKey;
  switches?: TasteCardSwitches;
  selectedPickIds?: string[];
  siteUrl?: string | null;
  className?: string;
  style?: React.CSSProperties;
}

const DEFAULT_SWITCHES: TasteCardSwitches = {
  showHeader: true,
  showTasteTitle: true,
  showTopPicks: true,
  showGenres: true,
  showBadges: false,
  showVerdicts: true,
  showStats: true,
  showTasteCircle: false,
  showCredit: true,
};

export interface IsSquareCrowdedParams {
  size: TasteCardSizeKey;
  switches: TasteCardSwitches;
  selectedPickCount: number;
  topGenreCount: number;
}

export function isTasteCardSquareCrowded({
  size,
  switches,
  selectedPickCount,
  topGenreCount,
}: IsSquareCrowdedParams): boolean {
  return (
    size === "square" &&
    Boolean(switches.showTopPicks) &&
    selectedPickCount > 0 &&
    Boolean(switches.showGenres) &&
    topGenreCount > 0 &&
    (Boolean(switches.showVerdicts) || Boolean(switches.showStats))
  );
}

export const TasteCard = React.forwardRef<HTMLDivElement, TasteCardProps>(
  function TasteCard(
    {
      data,
      theme = "midnight",
      size = "square",
      switches = DEFAULT_SWITCHES,
      selectedPickIds,
      siteUrl,
      className,
      style,
    },
    ref
  ) {
    const themeConfig = TASTE_CARD_THEMES[theme] ?? TASTE_CARD_THEMES.midnight;
    const sizeConfig = TASTE_CARD_SIZES[size] ?? TASTE_CARD_SIZES.square;
    const productionHost = getProductionHost(siteUrl);

    const tasteTitle = React.useMemo(() => {
      return getTasteTitle({
        verdictCounts: data.verdictCounts,
        totalRatings: data.totalRatings,
        topGenres: data.genreStats.topGenres,
        distinctGenreCount: data.genreStats.distinctGenreCount,
      });
    }, [data]);

    // Selected picks (up to 3)
    const selectedPicks = React.useMemo(() => {
      if (!selectedPickIds || selectedPickIds.length === 0) {
        return data.candidates.slice(0, 3);
      }
      const map = new Map(data.candidates.map((c) => [c.id, c]));
      const picks = [];
      for (const id of selectedPickIds) {
        const item = map.get(id);
        if (item) picks.push(item);
      }
      return picks.slice(0, 3);
    }, [data.candidates, selectedPickIds]);

    const initial =
      (data.profile.displayName ||
        data.profile.username ||
        "U")[0]?.toUpperCase() ?? "U";

    // Verdict percentages
    const vPct = data.verdictPercentages;

    // In Square (540x540), hide badges if space is tight rather than shrink text
    const isSquareCrowded = isTasteCardSquareCrowded({
      size,
      switches,
      selectedPickCount: selectedPicks.length,
      topGenreCount: data.genreStats.topGenres.length,
    });

    // Base container style with explicit fallback font stack
    const containerStyle: React.CSSProperties = {
      width: `${sizeConfig.width}px`,
      height: `${sizeConfig.height}px`,
      backgroundColor: themeConfig.background,
      color: themeConfig.textPrimary,
      borderColor: themeConfig.border,
      fontFamily:
        'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      boxSizing: "border-box",
      ...style,
    };

    return (
      <div
        ref={ref}
        data-testid="taste-card-root"
        className={`relative flex flex-col justify-between overflow-hidden border p-7 select-none sm:p-8 ${className ?? ""}`}
        style={containerStyle}
      >
        {/* Top Section */}
        <div className="flex flex-col gap-4">
          {/* Header Row: Wordmark + Profile */}
          <div
            className="flex items-center justify-between border-b pb-3.5"
            style={{ borderColor: themeConfig.border }}
          >
            <div className="flex items-center gap-2">
              <span
                style={{
                  fontFamily:
                    "Sora, Inter, -apple-system, BlinkMacSystemFont, sans-serif",
                  letterSpacing: "0.14em",
                  color: themeConfig.textPrimary,
                }}
                className="text-xs font-black tracking-widest uppercase"
              >
                KANON <span style={{ color: themeConfig.accent }}>LIGHT</span>
              </span>
            </div>

            {switches.showHeader && (
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: themeConfig.cardSurface,
                    border: `1px solid ${themeConfig.border}`,
                    color: themeConfig.accent,
                  }}
                >
                  {initial}
                </div>
                <div className="flex flex-col text-right">
                  <span
                    className="max-w-[140px] truncate text-xs font-bold"
                    style={{ color: themeConfig.textPrimary }}
                  >
                    {data.profile.displayName || data.profile.username}
                  </span>
                  <span
                    className="font-mono text-[10px]"
                    style={{ color: themeConfig.textMuted }}
                  >
                    @{data.profile.username}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Taste Title & Blurb */}
          {switches.showTasteTitle && (
            <div
              data-testid="card-section-taste-title"
              className="rounded-xl p-3.5"
              style={{
                backgroundColor: themeConfig.cardSurface,
                border: `1px solid ${themeConfig.border}`,
              }}
            >
              <div className="flex items-center gap-2">
                <Sparkles
                  className="h-4 w-4 shrink-0"
                  style={{ color: themeConfig.accent }}
                />
                <h3
                  style={{
                    fontFamily:
                      "Sora, Inter, -apple-system, BlinkMacSystemFont, sans-serif",
                    color: themeConfig.textPrimary,
                  }}
                  className="text-base font-extrabold"
                >
                  {tasteTitle.title}
                </h3>
              </div>
              <p
                className="mt-1 text-xs leading-relaxed"
                style={{ color: themeConfig.textMuted }}
              >
                {tasteTitle.sentence}
              </p>
            </div>
          )}

          {/* Top Picks */}
          {switches.showTopPicks && selectedPicks.length > 0 && (
            <div data-testid="card-section-top-picks" className="space-y-1.5">
              <span
                className="font-mono text-[10px] font-bold tracking-widest uppercase"
                style={{ color: themeConfig.textMuted }}
              >
                Top Picks
              </span>
              <div className="flex flex-col gap-1.5">
                {selectedPicks.map((pick) => (
                  <div
                    key={pick.id}
                    className="flex items-center justify-between rounded-lg px-2.5 py-1.5"
                    style={{
                      backgroundColor: themeConfig.cardSurface,
                      border: `1px solid ${themeConfig.border}`,
                    }}
                  >
                    <span
                      className="max-w-[340px] truncate text-xs font-semibold"
                      style={{ color: themeConfig.textPrimary }}
                    >
                      {pick.title}
                    </span>
                    <span
                      className="rounded px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase"
                      style={{
                        backgroundColor: themeConfig.background,
                        color: themeConfig.textMuted,
                        border: `1px solid ${themeConfig.border}`,
                      }}
                    >
                      {pick.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Favourite Genres */}
          {switches.showGenres && data.genreStats.topGenres.length > 0 && (
            <div data-testid="card-section-genres" className="space-y-1.5">
              <span
                className="font-mono text-[10px] font-bold tracking-widest uppercase"
                style={{ color: themeConfig.textMuted }}
              >
                Favourite Genres
              </span>
              <div className="flex flex-wrap gap-1.5">
                {data.genreStats.topGenres.slice(0, 3).map((g) => (
                  <span
                    key={g.slug}
                    className="rounded-full px-2.5 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: themeConfig.cardSurface,
                      border: `1px solid ${themeConfig.border}`,
                      color: themeConfig.textPrimary,
                    }}
                  >
                    {g.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Featured Badges */}
          {switches.showBadges &&
            data.featuredBadges &&
            data.featuredBadges.length > 0 &&
            !isSquareCrowded && (
              <div data-testid="card-section-badges" className="space-y-1.5">
                <span
                  className="font-mono text-[10px] font-bold tracking-widest uppercase"
                  style={{ color: themeConfig.textMuted }}
                >
                  Badges
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {data.featuredBadges.slice(0, 3).map((b) => (
                    <div
                      key={b.key}
                      className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                      style={{
                        backgroundColor: themeConfig.cardSurface,
                        border: `1px solid ${themeConfig.border}`,
                        color: themeConfig.textPrimary,
                      }}
                    >
                      <BadgeIcon
                        name={b.icon}
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: themeConfig.accent }}
                      />
                      <span style={{ color: themeConfig.textPrimary }}>
                        {b.name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>

        {/* Bottom Section */}
        <div className="flex flex-col gap-3.5 pt-2">
          {/* Verdict Mix */}
          {switches.showVerdicts && (
            <div data-testid="card-section-verdicts" className="space-y-1.5">
              <span
                className="font-mono text-[10px] font-bold tracking-widest uppercase"
                style={{ color: themeConfig.textMuted }}
              >
                Verdict Mix
              </span>

              {/* Progress Bar */}
              <div
                className="flex h-2.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: themeConfig.cardSurface }}
              >
                {vPct.skip > 0 && (
                  <div
                    style={{
                      width: `${vPct.skip}%`,
                      backgroundColor: themeConfig.verdicts.skip,
                    }}
                  />
                )}
                {vPct.decent > 0 && (
                  <div
                    style={{
                      width: `${vPct.decent}%`,
                      backgroundColor: themeConfig.verdicts.decent,
                    }}
                  />
                )}
                {vPct.recommended > 0 && (
                  <div
                    style={{
                      width: `${vPct.recommended}%`,
                      backgroundColor: themeConfig.verdicts.recommended,
                    }}
                  />
                )}
                {vPct.masterpiece > 0 && (
                  <div
                    style={{
                      width: `${vPct.masterpiece}%`,
                      backgroundColor: themeConfig.verdicts.masterpiece,
                    }}
                  />
                )}
              </div>

              {/* Legend Row */}
              <div className="grid grid-cols-4 gap-1 pt-0.5 text-center">
                {([1, 2, 3, 4] as VerdictLevel[]).map((lvl) => {
                  const opt = VERDICT_CONFIG[lvl];
                  const verdictColor =
                    lvl === 1
                      ? themeConfig.verdicts.skip
                      : lvl === 2
                        ? themeConfig.verdicts.decent
                        : lvl === 3
                          ? themeConfig.verdicts.recommended
                          : themeConfig.verdicts.masterpiece;
                  const pct =
                    lvl === 1
                      ? vPct.skip
                      : lvl === 2
                        ? vPct.decent
                        : lvl === 3
                          ? vPct.recommended
                          : vPct.masterpiece;
                  return (
                    <div
                      key={lvl}
                      className="flex items-center justify-center gap-1 font-mono text-[10px]"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: verdictColor }}
                      />
                      <span style={{ color: themeConfig.textMuted }}>
                        {opt.shortLabel}
                      </span>
                      <span
                        className="font-bold tabular-nums"
                        style={{ color: themeConfig.textPrimary }}
                      >
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stats Row */}
          {switches.showStats && (
            <div
              data-testid="card-section-stats"
              className="grid grid-cols-3 gap-2 rounded-xl px-3 py-2 text-center"
              style={{
                backgroundColor: themeConfig.cardSurface,
                border: `1px solid ${themeConfig.border}`,
              }}
            >
              <div>
                <span
                  className="font-mono text-xs font-bold tabular-nums"
                  style={{ color: themeConfig.textPrimary }}
                >
                  {data.totalRatings}
                </span>
                <p
                  className="font-mono text-[9px] tracking-wider uppercase"
                  style={{ color: themeConfig.textMuted }}
                >
                  Rated
                </p>
              </div>
              <div>
                <span
                  className="font-mono text-xs font-bold tabular-nums"
                  style={{ color: themeConfig.textPrimary }}
                >
                  {data.totalReviews}
                </span>
                <p
                  className="font-mono text-[9px] tracking-wider uppercase"
                  style={{ color: themeConfig.textMuted }}
                >
                  Reviews
                </p>
              </div>
              <div>
                <span
                  className="font-mono text-xs font-bold"
                  style={{ color: themeConfig.textPrimary }}
                >
                  {data.profile.memberSinceFormatted}
                </span>
                <p
                  className="font-mono text-[9px] tracking-wider uppercase"
                  style={{ color: themeConfig.textMuted }}
                >
                  Joined
                </p>
              </div>
            </div>
          )}

          {/* Taste Circle Match (Strict privacy invariant: number only, never a user identifier) */}
          {switches.showTasteCircle && data.bestMatchPercent !== null && (
            <div
              data-testid="card-section-taste-circle"
              className="flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: themeConfig.cardSurface,
                border: `1px solid ${themeConfig.border}`,
                color: themeConfig.accent,
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{data.bestMatchPercent}% best match in Taste Circle</span>
            </div>
          )}

          {/* Watermark / Credit Line */}
          {switches.showCredit && (
            <div
              data-testid="card-section-credit"
              className="flex items-center justify-between pt-1 font-mono text-[10px]"
              style={{ color: themeConfig.textMuted }}
            >
              <span className="font-bold tracking-wider">KANON LIGHT</span>
              <div className="flex items-center gap-1.5">
                <span>@{data.profile.username}</span>
                {productionHost && (
                  <>
                    <span>·</span>
                    <span>{productionHost}</span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);
