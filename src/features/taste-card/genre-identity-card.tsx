"use client";

import * as React from "react";
import type { TasteCardData } from "./queries";
import { getGenreIdentity, type GenreIdentityResult } from "./genre-identity";
import {
  TASTE_CARD_THEMES,
  TASTE_CARD_SIZES,
  type TasteCardThemeKey,
  type TasteCardSizeKey,
} from "./themes";
import { getProductionHost } from "@/features/seo/rules";
import { Compass, Flame, ShieldAlert } from "lucide-react";

export interface GenreIdentitySwitches {
  showHeader: boolean;
  showHeadline: boolean;
  showTopGenres: boolean;
  showHighlights: boolean;
  showStats: boolean;
  showCredit: boolean;
}

export interface GenreIdentityCardProps {
  data: TasteCardData;
  theme?: TasteCardThemeKey;
  size?: TasteCardSizeKey;
  switches?: GenreIdentitySwitches;
  siteUrl?: string | null;
  className?: string;
  style?: React.CSSProperties;
}

const DEFAULT_SWITCHES: GenreIdentitySwitches = {
  showHeader: true,
  showHeadline: true,
  showTopGenres: true,
  showHighlights: true,
  showStats: true,
  showCredit: true,
};

export const GenreIdentityCard = React.forwardRef<
  HTMLDivElement,
  GenreIdentityCardProps
>(function GenreIdentityCard(
  {
    data,
    theme = "midnight",
    size = "square",
    switches = DEFAULT_SWITCHES,
    siteUrl,
    className,
    style,
  },
  ref
) {
  const themeConfig = TASTE_CARD_THEMES[theme] ?? TASTE_CARD_THEMES.midnight;
  const sizeConfig = TASTE_CARD_SIZES[size] ?? TASTE_CARD_SIZES.square;
  const productionHost = getProductionHost(siteUrl);

  const identity: GenreIdentityResult = React.useMemo(() => {
    return getGenreIdentity({
      totalRatings: data.totalRatings,
      allGenres: data.genreStats.allGenres ?? data.genreStats.topGenres,
    });
  }, [data]);

  const initial =
    (data.profile.displayName ||
      data.profile.username ||
      "U")[0]?.toUpperCase() ?? "U";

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
      data-testid="genre-identity-card-root"
      className={`relative flex flex-col justify-between overflow-hidden border p-7 select-none sm:p-8 ${className ?? ""}`}
      style={containerStyle}
    >
      {/* Top Half */}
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

        {/* Headline Section */}
        {switches.showHeadline && (
          <div
            data-testid="genre-identity-headline"
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: themeConfig.cardSurface,
              borderColor: themeConfig.border,
            }}
          >
            <div className="mb-1 flex items-center gap-1.5">
              <Compass
                className="h-3.5 w-3.5"
                style={{ color: themeConfig.accent }}
              />
              <span
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{ color: themeConfig.textSecondary }}
              >
                My Genre Identity
              </span>
            </div>
            <p
              className="text-sm leading-snug font-semibold"
              style={{ color: themeConfig.textPrimary }}
            >
              {identity.sentence}
            </p>
          </div>
        )}

        {/* Top Genres Bars */}
        {switches.showTopGenres && identity.topGenres.length > 0 && (
          <div
            data-testid="genre-identity-top-genres"
            className="flex flex-col gap-2 rounded-2xl border p-4"
            style={{
              backgroundColor: themeConfig.cardSurface,
              borderColor: themeConfig.border,
            }}
          >
            <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase">
              <span style={{ color: themeConfig.textSecondary }}>
                Top Genres (Share of Rated Titles)
              </span>
              <span style={{ color: themeConfig.textMuted }}>Titles</span>
            </div>

            <div className="flex flex-col gap-2">
              {identity.topGenres.map((genre) => {
                const barPercent = Math.min(
                  100,
                  Math.max(8, genre.sharePercent)
                );
                return (
                  <div key={genre.slug} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span
                        className="truncate"
                        style={{ color: themeConfig.textPrimary }}
                      >
                        {genre.name}
                      </span>
                      <span
                        className="font-mono text-[11px]"
                        style={{ color: themeConfig.textMuted }}
                      >
                        {genre.count}{" "}
                        <span style={{ color: themeConfig.textSecondary }}>
                          ({genre.sharePercent}%)
                        </span>
                      </span>
                    </div>
                    {/* Horizontal Bar Track */}
                    <div
                      className="h-2 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: themeConfig.border }}
                    >
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${barPercent}%`,
                          backgroundColor: themeConfig.accent,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Highlights: Strongest & Toughest */}
        {switches.showHighlights && identity.strongest && identity.toughest && (
          <div
            data-testid="genre-identity-highlights"
            className="grid grid-cols-2 gap-3"
          >
            {/* Strongest */}
            <div
              className="flex flex-col gap-1 rounded-xl border p-3"
              style={{
                backgroundColor: themeConfig.cardSurface,
                borderColor: themeConfig.border,
              }}
            >
              <div className="flex items-center gap-1.5 text-[9px] font-bold tracking-wider uppercase">
                <Flame
                  className="h-3 w-3"
                  style={{ color: themeConfig.verdicts.recommended }}
                />
                <span style={{ color: themeConfig.textSecondary }}>
                  Strongest Genre
                </span>
              </div>
              <span
                className="truncate text-xs font-bold"
                style={{ color: themeConfig.textPrimary }}
              >
                {identity.strongest.name}
              </span>
              <span
                className="font-mono text-[10px]"
                style={{ color: themeConfig.textMuted }}
              >
                {identity.strongest.verdictAvg}/4 avg (
                {identity.strongest.count} titles)
              </span>
            </div>

            {/* Toughest On */}
            <div
              className="flex flex-col gap-1 rounded-xl border p-3"
              style={{
                backgroundColor: themeConfig.cardSurface,
                borderColor: themeConfig.border,
              }}
            >
              <div className="flex items-center gap-1.5 text-[9px] font-bold tracking-wider uppercase">
                <ShieldAlert
                  className="h-3 w-3"
                  style={{ color: themeConfig.verdicts.skip }}
                />
                <span style={{ color: themeConfig.textSecondary }}>
                  Toughest On
                </span>
              </div>
              <span
                className="truncate text-xs font-bold"
                style={{ color: themeConfig.textPrimary }}
              >
                {identity.toughest.name}
              </span>
              <span
                className="font-mono text-[10px]"
                style={{ color: themeConfig.textMuted }}
              >
                {identity.toughest.verdictAvg}/4 avg ({identity.toughest.count}{" "}
                titles)
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Section: Stats & Watermark */}
      <div className="flex flex-col gap-3">
        {/* Stats Row */}
        {switches.showStats && (
          <div
            data-testid="genre-identity-stats"
            className="flex items-center justify-between border-t pt-3"
            style={{ borderColor: themeConfig.border }}
          >
            <div className="flex flex-col">
              <span
                className="text-[9px] font-bold tracking-wider uppercase"
                style={{ color: themeConfig.textMuted }}
              >
                Titles Rated
              </span>
              <span
                className="font-mono text-xs font-bold"
                style={{ color: themeConfig.textPrimary }}
              >
                {data.totalRatings}
              </span>
            </div>

            <div className="flex flex-col text-center">
              <span
                className="text-[9px] font-bold tracking-wider uppercase"
                style={{ color: themeConfig.textMuted }}
              >
                Distinct Genres
              </span>
              <span
                className="font-mono text-xs font-bold"
                style={{ color: themeConfig.textPrimary }}
              >
                {identity.distinctGenres}
              </span>
            </div>

            <div className="flex flex-col text-right">
              <span
                className="text-[9px] font-bold tracking-wider uppercase"
                style={{ color: themeConfig.textMuted }}
              >
                Member Since
              </span>
              <span
                className="text-xs font-medium"
                style={{ color: themeConfig.textSecondary }}
              >
                {data.profile.memberSinceFormatted}
              </span>
            </div>
          </div>
        )}

        {/* Footer Credit & Host Watermark */}
        {switches.showCredit && (
          <div
            className="flex items-center justify-between text-[10px]"
            style={{ color: themeConfig.textMuted }}
          >
            <span
              style={{
                fontFamily:
                  "Sora, Inter, -apple-system, BlinkMacSystemFont, sans-serif",
                letterSpacing: "0.12em",
                color: themeConfig.textSecondary,
              }}
              className="font-bold tracking-widest uppercase"
            >
              KANON LIGHT
            </span>

            <div className="flex items-center gap-1.5 font-mono text-[10px]">
              <span>@{data.profile.username}</span>
              {productionHost && (
                <>
                  <span>•</span>
                  <span>{productionHost}</span>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
