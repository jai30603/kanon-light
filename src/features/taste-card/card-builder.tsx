"use client";

import * as React from "react";
import { toPng, toBlob } from "html-to-image";
import type { TasteCardData, CandidatePick } from "./queries";
import {
  TasteCard,
  type TasteCardSwitches,
  isTasteCardSquareCrowded,
} from "./taste-card";
import {
  GenreIdentityCard,
  type GenreIdentitySwitches,
} from "./genre-identity-card";
import { getGenreIdentity } from "./genre-identity";
import { generateGenreIdentityText } from "./genre-identity-text";
import { getTasteTitle } from "./taste-title";
import { generateCardText } from "./card-text";
import {
  TASTE_CARD_SIZES,
  type TasteCardThemeKey,
  type TasteCardSizeKey,
} from "./themes";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Card } from "@/components/ui/card";
import {
  Download,
  Copy,
  Share2,
  Loader2,
  Sparkles,
  Sliders,
  Check,
  Link2,
  Compass,
} from "lucide-react";
import { logger } from "@/lib/logger";

export type TasteCardKind = "taste" | "genre-identity";

export interface TasteCardBuilderProps {
  data: TasteCardData;
  siteUrl: string | null;
  publicPageEnabled?: boolean;
  isAccountPublic?: boolean;
  searchIndexingOptOut?: boolean;
  badgesDisabledHint?: string | null;
  initialSwitches?: Partial<TasteCardSwitches>;
  initialSize?: TasteCardSizeKey;
}

export interface BuildPublicCardUrlOptions {
  origin: string;
  username: string;
  theme: TasteCardThemeKey;
  switches: TasteCardSwitches;
  candidates: CandidatePick[];
  selectedPickIds: string[];
}

export function buildPublicCardUrl({
  origin,
  username,
  theme,
  switches,
  candidates,
  selectedPickIds,
}: BuildPublicCardUrlOptions): string {
  const activeSections: string[] = [];
  if (switches.showTopPicks) activeSections.push("picks");
  if (switches.showGenres) activeSections.push("genres");
  if (switches.showBadges) activeSections.push("badges");
  if (switches.showVerdicts) activeSections.push("verdicts");
  if (switches.showStats) activeSections.push("stats");

  const eligiblePickSlugs = candidates
    .filter((c) => selectedPickIds.includes(c.id))
    .filter(
      (c) => typeof c.verdict === "number" && c.verdict >= 3 && Boolean(c.slug)
    )
    .slice(0, 3)
    .map((c) => c.slug);

  const cleanOrigin = origin.replace(/\/+$/, "");
  return `${cleanOrigin}/u/${username}/card?theme=${theme}&sections=${activeSections.join(",")}&picks=${eligiblePickSlugs.join(",")}`;
}

interface SwitchItemProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (val: boolean) => void;
  disabled?: boolean;
  badge?: string;
  hint?: React.ReactNode;
}

function SwitchItem({
  id,
  label,
  description,
  checked,
  onChange,
  disabled = false,
  badge,
  hint,
}: SwitchItemProps) {
  return (
    <div className="py-2">
      <div className="flex items-center justify-between">
        <div className="min-w-0 pr-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor={id}
              className={`text-text text-sm font-medium select-none ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
            >
              {label}
            </label>
            {badge && (
              <span className="border-border bg-surface-2 text-muted rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase">
                {badge}
              </span>
            )}
          </div>
          {description && (
            <p className="text-muted text-xs leading-snug">{description}</p>
          )}
        </div>

        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          onClick={() => !disabled && onChange(!checked)}
          className={`focus-visible:ring-ring relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 ${
            checked ? "bg-primary" : "border-border bg-surface-2"
          } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-sm transition duration-200 ease-in-out ${
              checked
                ? "bg-primary-foreground translate-x-5"
                : "bg-muted translate-x-0"
            }`}
          />
        </button>
      </div>
      {hint && (
        <p
          data-testid="badges-square-crowded-hint"
          className="text-text-secondary mt-1 text-xs leading-relaxed"
        >
          {hint}
        </p>
      )}
    </div>
  );
}

export interface ExecuteCardShareOptions {
  text: string;
  exportNode?: HTMLElement | null;
  siteUrl?: string | null;
  toast: (opts: {
    title: string;
    description: string;
    type?: "info" | "success" | "danger";
  }) => void;
}

export async function executeCardShare({
  text,
  exportNode,
  siteUrl,
  toast,
}: ExecuteCardShareOptions): Promise<void> {
  try {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      let sharedWithFile = false;

      if (exportNode) {
        try {
          if (typeof document !== "undefined" && document.fonts?.ready) {
            await document.fonts.ready;
          }
          const blob = await toBlob(exportNode, {
            pixelRatio: 2,
            cacheBust: true,
          });

          if (blob) {
            const file = new File([blob], "kanon-taste-card.png", {
              type: "image/png",
            });

            if (navigator.canShare?.({ files: [file] })) {
              await navigator.share({
                title: "My Taste Card · Kanon Light",
                text,
                files: [file],
              });
              sharedWithFile = true;
            }
          }
        } catch (fileErr) {
          if (fileErr instanceof Error && fileErr.name === "AbortError") {
            return;
          }
        }
      }

      if (!sharedWithFile) {
        await navigator.share({
          title: "My Taste Card · Kanon Light",
          text,
          url: siteUrl || undefined,
        });
      }
    } else {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      toast({
        title: "Text Copied",
        description: "Sharing not supported; card text copied to clipboard.",
        type: "success",
      });
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") return;
    toast({
      title: "Share Failed",
      description: "Could not share card.",
      type: "danger",
    });
  }
}

export function TasteCardBuilder({
  data,
  siteUrl,
  publicPageEnabled = false,
  isAccountPublic = true,
  searchIndexingOptOut = false,
  badgesDisabledHint = null,
  initialSwitches,
  initialSize,
}: TasteCardBuilderProps) {
  const { toast } = useToast();

  const isPublicEligible =
    publicPageEnabled && isAccountPublic && !searchIndexingOptOut;

  let publicIneligibleReason: string | null = null;
  if (!publicPageEnabled) {
    publicIneligibleReason = "Public card pages are currently disabled.";
  } else if (!isAccountPublic) {
    publicIneligibleReason = "Private accounts have no public card link.";
  } else if (searchIndexingOptOut) {
    publicIneligibleReason =
      "Accounts opted out of search indexing have no public card link.";
  }

  const [theme, setTheme] = React.useState<TasteCardThemeKey>("midnight");
  const [size, setSize] = React.useState<TasteCardSizeKey>(
    initialSize ?? "square"
  );
  const [cardKind, setCardKind] = React.useState<TasteCardKind>("taste");

  const genreIdentity = React.useMemo(() => {
    return getGenreIdentity({
      totalRatings: data.totalRatings,
      allGenres: data.genreStats.allGenres ?? data.genreStats.topGenres,
    });
  }, [data]);

  const [switches, setSwitches] = React.useState<TasteCardSwitches>({
    showHeader: true,
    showTasteTitle: true,
    showTopPicks: data.candidates.length > 0,
    showGenres: data.genreStats.topGenres.length > 0,
    showBadges: false,
    showVerdicts: true,
    showStats: true,
    showTasteCircle: false,
    showCredit: true,
    ...initialSwitches,
  });

  const [genreSwitches, setGenreSwitches] =
    React.useState<GenreIdentitySwitches>({
      showHeader: true,
      showHeadline: true,
      showTopGenres: true,
      showHighlights: Boolean(
        genreIdentity.strongest && genreIdentity.toughest
      ),
      showStats: true,
      showCredit: true,
    });

  const [selectedPickIds, setSelectedPickIds] = React.useState<string[]>(() =>
    data.candidates.slice(0, 3).map((c) => c.id)
  );

  const [isExporting, setIsExporting] = React.useState(false);
  const [isSharing, setIsSharing] = React.useState(false);

  const exportRef = React.useRef<HTMLDivElement>(null);

  const sizeConfig = TASTE_CARD_SIZES[size] ?? TASTE_CARD_SIZES.square;

  // Responsive scale factor for live preview
  const previewScale = React.useMemo(() => {
    if (size === "story") return 0.65;
    if (size === "portrait") return 0.55;
    return 0.62;
  }, [size]);

  const tasteTitle = React.useMemo(() => {
    return getTasteTitle({
      verdictCounts: data.verdictCounts,
      totalRatings: data.totalRatings,
      topGenres: data.genreStats.topGenres,
      distinctGenreCount: data.genreStats.distinctGenreCount,
    });
  }, [data]);

  const togglePick = (id: string) => {
    setSelectedPickIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((p) => p !== id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleDownloadPng = async () => {
    setIsExporting(true);
    try {
      if (typeof document !== "undefined" && document.fonts?.ready) {
        await document.fonts.ready;
      }

      const node = exportRef.current;
      if (!node) throw new Error("Card DOM node not found");

      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
      });

      const a = document.createElement("a");
      a.download =
        cardKind === "genre-identity"
          ? "kanon-genre-identity-card.png"
          : "kanon-taste-card.png";
      a.href = dataUrl;
      a.click();

      toast({
        title: "Card Downloaded",
        description: `Saved as ${a.download}`,
        type: "success",
      });
    } catch (err) {
      logger.error("Taste card export error:", err);
      toast({
        title: "Export Failed",
        description: "Could not generate card image. Please try again.",
        type: "danger",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const buildCardText = () => {
    if (cardKind === "genre-identity") {
      return generateGenreIdentityText(
        {
          displayName: data.profile.displayName || data.profile.username,
          username: data.profile.username,
          memberSinceFormatted: data.profile.memberSinceFormatted,
          totalRatings: data.totalRatings,
          genreIdentity,
          siteUrl,
        },
        {
          header: genreSwitches.showHeader,
          headline: genreSwitches.showHeadline,
          topGenres: genreSwitches.showTopGenres,
          highlights: genreSwitches.showHighlights,
          stats: genreSwitches.showStats,
        }
      );
    }

    const selectedPicks = data.candidates
      .filter((c) => selectedPickIds.includes(c.id))
      .slice(0, 3);

    return generateCardText(
      {
        displayName: data.profile.displayName || data.profile.username,
        username: data.profile.username,
        memberSinceFormatted: data.profile.memberSinceFormatted,
        totalRatings: data.totalRatings,
        totalReviews: data.totalReviews,
        verdictPercentages: data.verdictPercentages,
        tasteTitle,
        selectedPicks: selectedPicks.map((p) => p.title),
        topGenres: data.genreStats.topGenres.slice(0, 3).map((g) => g.name),
        badges:
          switches.showBadges && data.featuredBadges
            ? data.featuredBadges.map((b) => b.name)
            : undefined,
        bestMatchPercent: data.bestMatchPercent,
        siteUrl,
      },
      {
        header: switches.showHeader,
        tasteTitle: switches.showTasteTitle,
        topPicks: switches.showTopPicks,
        genres: switches.showGenres,
        badges: switches.showBadges,
        verdicts: switches.showVerdicts,
        stats: switches.showStats,
        tasteCircle: switches.showTasteCircle,
      }
    );
  };

  const handleCopyText = async () => {
    try {
      const text = buildCardText();
      await navigator.clipboard.writeText(text);

      toast({
        title: "Text Copied",
        description: "Taste card text copied to clipboard.",
        type: "success",
      });
    } catch {
      toast({
        title: "Copy Failed",
        description: "Could not copy to clipboard.",
        type: "danger",
      });
    }
  };

  // Selected picks mapped to candidate objects
  const selectedPicks = React.useMemo(() => {
    return data.candidates.filter((c) => selectedPickIds.includes(c.id));
  }, [data.candidates, selectedPickIds]);

  // Check if any chosen pick is not public-eligible (verdict < 3 or null/undefined rating)
  const hasIneligiblePick = React.useMemo(() => {
    return (
      switches.showTopPicks &&
      selectedPicks.some((c) => typeof c.verdict !== "number" || c.verdict < 3)
    );
  }, [switches.showTopPicks, selectedPicks]);

  const handleCopyPublicLink = async () => {
    try {
      const origin =
        typeof window !== "undefined" && window.location?.origin
          ? window.location.origin
          : (siteUrl || "").replace(/\/+$/, "");

      const publicUrl = buildPublicCardUrl({
        origin,
        username: data.profile.username,
        theme,
        switches,
        candidates: data.candidates,
        selectedPickIds,
      });

      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(publicUrl);
      }

      toast({
        title: "Public Link Copied",
        description: "Public taste card URL copied to clipboard.",
        type: "success",
      });
    } catch {
      toast({
        title: "Copy Failed",
        description: "Could not copy link to clipboard.",
        type: "danger",
      });
    }
  };

  const handleShare = async () => {
    setIsSharing(true);
    try {
      await executeCardShare({
        text: buildCardText(),
        exportNode: exportRef.current,
        siteUrl,
        toast,
      });
    } finally {
      setIsSharing(false);
    }
  };

  const hasFeaturedBadges = Boolean(
    data.featuredBadges && data.featuredBadges.length > 0
  );
  const badgesBadgeText =
    badgesDisabledHint ??
    (!hasFeaturedBadges ? "Earn and feature badges first" : undefined);

  const isSquareCrowded = isTasteCardSquareCrowded({
    size,
    switches,
    selectedPickCount: selectedPicks.length,
    topGenreCount: data.genreStats.topGenres.length,
  });

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8">
      {/* Off-screen fixed element for retina html-to-image capture */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-9999px",
          top: "-9999px",
          opacity: 0,
          pointerEvents: "none",
        }}
      >
        {cardKind === "taste" ? (
          <TasteCard
            ref={exportRef}
            data={data}
            theme={theme}
            size={size}
            switches={switches}
            selectedPickIds={selectedPickIds}
            siteUrl={siteUrl}
          />
        ) : (
          <GenreIdentityCard
            ref={exportRef}
            data={data}
            theme={theme}
            size={size}
            switches={genreSwitches}
            siteUrl={siteUrl}
          />
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left Column: Live Preview */}
        <div className="flex flex-col items-center justify-center lg:col-span-6 xl:col-span-7">
          <div className="border-border bg-surface-2/60 relative flex w-full flex-col items-center justify-center overflow-hidden rounded-[var(--radius-card)] border p-4 shadow-sm sm:p-6">
            <div
              className="relative flex items-center justify-center"
              style={{
                width: `${sizeConfig.width * previewScale}px`,
                height: `${sizeConfig.height * previewScale}px`,
              }}
            >
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: "top left",
                  width: `${sizeConfig.width}px`,
                  height: `${sizeConfig.height}px`,
                }}
              >
                {cardKind === "taste" ? (
                  <TasteCard
                    data={data}
                    theme={theme}
                    size={size}
                    switches={switches}
                    selectedPickIds={selectedPickIds}
                    siteUrl={siteUrl}
                  />
                ) : (
                  <GenreIdentityCard
                    data={data}
                    theme={theme}
                    size={size}
                    switches={genreSwitches}
                    siteUrl={siteUrl}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Quick Actions Under Preview */}
          <div className="mt-5 flex w-full flex-col items-center gap-2">
            <div className="flex w-full flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                variant="default"
                disabled={isExporting}
                onClick={handleDownloadPng}
                className="gap-2 rounded-full px-5"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating PNG...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>Download PNG</span>
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={handleCopyText}
                className="gap-2 rounded-full px-5"
              >
                <Copy className="h-4 w-4" />
                <span>Copy Text</span>
              </Button>

              {cardKind === "taste" && isPublicEligible && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyPublicLink}
                  className="gap-2 rounded-full px-5"
                >
                  <Link2 className="h-4 w-4" />
                  <span>Copy Public Link</span>
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                disabled={isSharing}
                onClick={handleShare}
                className="gap-2 rounded-full px-5"
              >
                {isSharing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                <span>Share</span>
              </Button>
            </div>

            {/* Ineligible reason if no public link */}
            {cardKind === "taste" &&
              !isPublicEligible &&
              publicIneligibleReason && (
                <p
                  data-testid="public-link-ineligible-reason"
                  className="text-muted text-center text-xs"
                >
                  {publicIneligibleReason}
                </p>
              )}

            {/* Warning if any chosen pick is not public eligible */}
            {cardKind === "taste" && isPublicEligible && hasIneligiblePick && (
              <p
                data-testid="public-link-picks-warning"
                className="text-muted text-center text-xs"
              >
                Favourites you haven&apos;t rated Recommended or Masterpiece
                aren&apos;t shown on the public card.
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Customization Controls */}
        <div className="space-y-6 lg:col-span-6 xl:col-span-5">
          <Card className="border-border bg-surface space-y-6 rounded-[var(--radius-card)] border p-5 shadow-xs sm:p-6">
            {/* Card Kind Switch */}
            <div className="space-y-2">
              <label className="text-text font-heading flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase">
                <Compass className="text-accent-fg h-3.5 w-3.5" />
                Card Type
              </label>
              <SegmentedControl<TasteCardKind>
                options={[
                  { value: "taste", label: "Taste Card" },
                  {
                    value: "genre-identity",
                    label: "Genre Identity",
                    disabled: !genreIdentity.eligible,
                  },
                ]}
                value={cardKind}
                onChange={setCardKind}
                className="w-full"
              />
              {!genreIdentity.eligible && genreIdentity.reasonIfNot && (
                <p
                  data-testid="genre-identity-disabled-reason"
                  className="text-muted text-xs"
                >
                  {genreIdentity.reasonIfNot}
                </p>
              )}
            </div>

            {/* Format & Dimensions */}
            <div className="space-y-2">
              <label className="text-text font-heading flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase">
                <Sliders className="text-accent-fg h-3.5 w-3.5" />
                Format & Size
              </label>
              <SegmentedControl<TasteCardSizeKey>
                options={[
                  { value: "square", label: "Square (1:1)" },
                  { value: "portrait", label: "Portrait (4:5)" },
                  { value: "story", label: "Story (9:16)" },
                ]}
                value={size}
                onChange={setSize}
                className="w-full"
              />
            </div>

            {/* Color Theme */}
            <div className="space-y-2">
              <label className="text-text font-heading flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase">
                <Sparkles className="text-accent-fg h-3.5 w-3.5" />
                Theme
              </label>
              <SegmentedControl<TasteCardThemeKey>
                options={[
                  { value: "midnight", label: "Midnight" },
                  { value: "graphite", label: "Graphite" },
                  { value: "outline", label: "Outline" },
                ]}
                value={theme}
                onChange={setTheme}
                className="w-full"
              />
            </div>

            {/* Section Toggles */}
            <div className="border-border/60 border-t pt-4">
              <h4 className="text-muted font-heading mb-2 text-xs font-bold tracking-wider uppercase">
                Card Sections
              </h4>
              {cardKind === "taste" ? (
                <div className="divide-border/40 divide-y">
                  <SwitchItem
                    id="switch-header"
                    label="Profile Header"
                    description="Avatar, display name, and @username"
                    checked={switches.showHeader}
                    onChange={(v) =>
                      setSwitches((s) => ({ ...s, showHeader: v }))
                    }
                  />

                  <SwitchItem
                    id="switch-taste-title"
                    label="Taste Title & Blurb"
                    description="Rule-based archetype derived from your verdicts"
                    checked={switches.showTasteTitle}
                    onChange={(v) =>
                      setSwitches((s) => ({ ...s, showTasteTitle: v }))
                    }
                  />

                  <SwitchItem
                    id="switch-top-picks"
                    label="Top Picks"
                    description="Up to 3 titles from favorites & masterpieces"
                    checked={switches.showTopPicks}
                    onChange={(v) =>
                      setSwitches((s) => ({ ...s, showTopPicks: v }))
                    }
                    disabled={data.candidates.length === 0}
                  />

                  {switches.showTopPicks && data.candidates.length > 0 && (
                    <div className="bg-surface-2/60 my-2 space-y-2 rounded-xl p-3">
                      <span className="text-muted block text-xs font-medium">
                        Select up to 3 titles ({selectedPickIds.length}/3
                        chosen):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {data.candidates.map((c) => {
                          const isChosen = selectedPickIds.includes(c.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => togglePick(c.id)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                                isChosen
                                  ? "bg-primary text-primary-foreground font-semibold"
                                  : "bg-surface border-border text-muted hover:text-text border"
                              }`}
                            >
                              {isChosen && <Check className="h-3 w-3" />}
                              <span className="max-w-[150px] truncate">
                                {c.title}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <SwitchItem
                    id="switch-genres"
                    label="Favourite Genres"
                    description="Top 3 genres from your recommended & peak titles"
                    checked={switches.showGenres}
                    onChange={(v) =>
                      setSwitches((s) => ({ ...s, showGenres: v }))
                    }
                    disabled={data.genreStats.topGenres.length === 0}
                  />

                  <SwitchItem
                    id="switch-verdicts"
                    label="Verdict Mix"
                    description="Percentage breakdown across the 4 verdict tiers"
                    checked={switches.showVerdicts}
                    onChange={(v) =>
                      setSwitches((s) => ({ ...s, showVerdicts: v }))
                    }
                  />

                  <SwitchItem
                    id="switch-stats"
                    label="Stats Row"
                    description="Titles rated, reviews written, and joined date"
                    checked={switches.showStats}
                    onChange={(v) =>
                      setSwitches((s) => ({ ...s, showStats: v }))
                    }
                  />

                  {/* Taste Circle (ONLY present if bestMatchPercent !== null) */}
                  {data.bestMatchPercent !== null && (
                    <SwitchItem
                      id="switch-taste-circle"
                      label="Taste Circle Match"
                      description="Displays your highest match % (never reveals counterpart identity)"
                      checked={switches.showTasteCircle}
                      onChange={(v) =>
                        setSwitches((s) => ({ ...s, showTasteCircle: v }))
                      }
                    />
                  )}

                  {/* Badges switch */}
                  <SwitchItem
                    id="switch-badges"
                    label="Badges"
                    description="Achievement badges on your card"
                    checked={switches.showBadges ?? false}
                    onChange={(v) =>
                      setSwitches((s) => ({ ...s, showBadges: v }))
                    }
                    disabled={!hasFeaturedBadges}
                    badge={!hasFeaturedBadges ? badgesBadgeText : undefined}
                    hint={
                      switches.showBadges && isSquareCrowded
                        ? "No room in Square. Try Portrait or Story, or turn off a section."
                        : undefined
                    }
                  />

                  <SwitchItem
                    id="switch-credit"
                    label="Watermark & Credit"
                    description="Wordmark and username credit line"
                    checked={switches.showCredit}
                    onChange={(v) =>
                      setSwitches((s) => ({ ...s, showCredit: v }))
                    }
                  />
                </div>
              ) : (
                <div className="divide-border/40 divide-y">
                  <SwitchItem
                    id="switch-genre-header"
                    label="Profile Header"
                    description="Avatar, display name, and @username"
                    checked={genreSwitches.showHeader}
                    onChange={(v) =>
                      setGenreSwitches((s) => ({ ...s, showHeader: v }))
                    }
                  />

                  <SwitchItem
                    id="switch-genre-headline"
                    label="Headline & Blurb"
                    description="Rule-based sentence derived from your top genres"
                    checked={genreSwitches.showHeadline}
                    onChange={(v) =>
                      setGenreSwitches((s) => ({ ...s, showHeadline: v }))
                    }
                  />

                  <SwitchItem
                    id="switch-genre-top-genres"
                    label="Top Genres"
                    description="Up to 5 horizontal bars with title counts & shares"
                    checked={genreSwitches.showTopGenres}
                    onChange={(v) =>
                      setGenreSwitches((s) => ({ ...s, showTopGenres: v }))
                    }
                    disabled={genreIdentity.topGenres.length === 0}
                  />

                  <SwitchItem
                    id="switch-genre-highlights"
                    label="Strongest & Toughest"
                    description="Genres with highest and lowest average verdicts (>= 3 rated titles)"
                    checked={genreSwitches.showHighlights}
                    onChange={(v) =>
                      setGenreSwitches((s) => ({ ...s, showHighlights: v }))
                    }
                    disabled={
                      !genreIdentity.strongest || !genreIdentity.toughest
                    }
                  />

                  <SwitchItem
                    id="switch-genre-stats"
                    label="Stats Row"
                    description="Titles rated, distinct genres, and joined date"
                    checked={genreSwitches.showStats}
                    onChange={(v) =>
                      setGenreSwitches((s) => ({ ...s, showStats: v }))
                    }
                  />

                  <SwitchItem
                    id="switch-genre-credit"
                    label="Watermark & Credit"
                    description="Wordmark and username credit line"
                    checked={genreSwitches.showCredit}
                    onChange={(v) =>
                      setGenreSwitches((s) => ({ ...s, showCredit: v }))
                    }
                  />
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
