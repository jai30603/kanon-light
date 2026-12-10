"use client";

import * as React from "react";
import { MediaType } from "@/lib/types";
import { TypeBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useRealCoversEnabled } from "@/components/ui/covers-context";

export type CoverSize = "xs" | "sm" | "md" | "lg" | "responsive";
export type CoverAspectRatio = "poster" | "square" | "wide";

export interface GeneratedCoverProps {
  id?: string;
  title: string;
  type?: MediaType | string;
  year?: number | string | null;
  format?: string | null;
  coverUrl?: string | null;
  size?: CoverSize;
  aspectRatio?: CoverAspectRatio;
  showTypeBadge?: boolean;
  showDetails?: boolean;
  initialImageError?: boolean;
  className?: string;
}

/**
 * 32-bit FNV-1a deterministic string hashing
 */
function hashString(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getTitleInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
}

/**
 * Deterministic token-only fallback palettes built exclusively from
 * --surface-2, --elevated, --border and accent tokens (--primary, --purple, --cyan, --amber, --rose).
 */
const COVER_PALETTES = [
  {
    gradient:
      "radial-gradient(ellipse at 85% 15%, color-mix(in srgb, var(--primary) 24%, transparent) 0%, transparent 65%), linear-gradient(145deg, var(--elevated) 0%, var(--surface-2) 100%)",
    accentBorder: "color-mix(in srgb, var(--primary) 30%, var(--border))",
    patternColor: "color-mix(in srgb, var(--primary) 16%, transparent)",
    accentBar: "color-mix(in srgb, var(--primary) 75%, transparent)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 15% 85%, color-mix(in srgb, var(--purple) 28%, transparent) 0%, transparent 65%), linear-gradient(145deg, var(--elevated) 0%, var(--surface-2) 100%)",
    accentBorder: "color-mix(in srgb, var(--purple) 32%, var(--border))",
    patternColor: "color-mix(in srgb, var(--purple) 18%, transparent)",
    accentBar: "color-mix(in srgb, var(--purple) 80%, transparent)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 85% 85%, color-mix(in srgb, var(--cyan) 26%, transparent) 0%, transparent 65%), linear-gradient(145deg, var(--elevated) 0%, var(--surface-2) 100%)",
    accentBorder: "color-mix(in srgb, var(--cyan) 30%, var(--border))",
    patternColor: "color-mix(in srgb, var(--cyan) 18%, transparent)",
    accentBar: "color-mix(in srgb, var(--cyan) 80%, transparent)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 15% 15%, color-mix(in srgb, var(--amber) 26%, transparent) 0%, transparent 65%), linear-gradient(145deg, var(--elevated) 0%, var(--surface-2) 100%)",
    accentBorder: "color-mix(in srgb, var(--amber) 30%, var(--border))",
    patternColor: "color-mix(in srgb, var(--amber) 18%, transparent)",
    accentBar: "color-mix(in srgb, var(--amber) 80%, transparent)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 75% 25%, color-mix(in srgb, var(--rose) 26%, transparent) 0%, transparent 65%), linear-gradient(145deg, var(--elevated) 0%, var(--surface-2) 100%)",
    accentBorder: "color-mix(in srgb, var(--rose) 30%, var(--border))",
    patternColor: "color-mix(in srgb, var(--rose) 18%, transparent)",
    accentBar: "color-mix(in srgb, var(--rose) 80%, transparent)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 50% 10%, color-mix(in srgb, var(--purple) 22%, transparent) 0%, transparent 60%), radial-gradient(ellipse at 80% 90%, color-mix(in srgb, var(--cyan) 20%, transparent) 0%, transparent 60%), linear-gradient(145deg, var(--elevated) 0%, var(--surface-2) 100%)",
    accentBorder: "color-mix(in srgb, var(--purple) 28%, var(--border))",
    patternColor: "color-mix(in srgb, var(--purple) 15%, transparent)",
    accentBar: "color-mix(in srgb, var(--cyan) 75%, transparent)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 80% 20%, color-mix(in srgb, var(--cyan) 24%, transparent) 0%, transparent 60%), radial-gradient(ellipse at 20% 80%, color-mix(in srgb, var(--amber) 20%, transparent) 0%, transparent 60%), linear-gradient(145deg, var(--elevated) 0%, var(--surface-2) 100%)",
    accentBorder: "color-mix(in srgb, var(--cyan) 28%, var(--border))",
    patternColor: "color-mix(in srgb, var(--cyan) 15%, transparent)",
    accentBar: "color-mix(in srgb, var(--amber) 75%, transparent)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 70% 70%, color-mix(in srgb, var(--rose) 24%, transparent) 0%, transparent 60%), radial-gradient(ellipse at 30% 20%, color-mix(in srgb, var(--purple) 20%, transparent) 0%, transparent 60%), linear-gradient(145deg, var(--elevated) 0%, var(--surface-2) 100%)",
    accentBorder: "color-mix(in srgb, var(--rose) 28%, var(--border))",
    patternColor: "color-mix(in srgb, var(--rose) 15%, transparent)",
    accentBar: "color-mix(in srgb, var(--rose) 75%, transparent)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 15% 50%, color-mix(in srgb, var(--primary) 22%, transparent) 0%, transparent 65%), radial-gradient(ellipse at 85% 80%, color-mix(in srgb, var(--cyan) 18%, transparent) 0%, transparent 60%), linear-gradient(145deg, var(--elevated) 0%, var(--surface-2) 100%)",
    accentBorder: "color-mix(in srgb, var(--primary) 28%, var(--border))",
    patternColor: "color-mix(in srgb, var(--primary) 14%, transparent)",
    accentBar: "color-mix(in srgb, var(--primary) 75%, transparent)",
  },
];

/**
 * 4 Subtle Geometric SVG Motifs
 */
function renderPattern(patternIdx: number, patternColor: string) {
  switch (patternIdx) {
    case 0: // Diagonal architectural lines
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-70"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id={`diag-${patternIdx}`}
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(35)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="24"
                stroke={patternColor}
                strokeWidth="1.5"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#diag-${patternIdx})`} />
        </svg>
      );
    case 1: // Concentric Radiance / Circles in corner
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-60"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="90%"
            cy="15%"
            r="60"
            fill="none"
            stroke={patternColor}
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <circle
            cx="90%"
            cy="15%"
            r="110"
            fill="none"
            stroke={patternColor}
            strokeWidth="1"
          />
          <circle
            cx="90%"
            cy="15%"
            r="160"
            fill="none"
            stroke={patternColor}
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        </svg>
      );
    case 2: // Dot Matrix Grid
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-50"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id={`dots-${patternIdx}`}
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="1" fill={patternColor} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#dots-${patternIdx})`} />
        </svg>
      );
    default: // Isometric Diamond Wireframe
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id={`diamond-${patternIdx}`}
              width="30"
              height="30"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 15 0 L 30 15 L 15 30 L 0 15 Z"
                fill="none"
                stroke={patternColor}
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect
            width="100%"
            height="100%"
            fill={`url(#diamond-${patternIdx})`}
          />
        </svg>
      );
  }
}

export function GeneratedCover({
  id,
  title,
  type,
  year,
  format,
  coverUrl,
  size = "md",
  aspectRatio = "poster",
  showTypeBadge = true,
  showDetails = true,
  initialImageError = false,
  className,
}: GeneratedCoverProps) {
  const [hasImageError, setHasImageError] = React.useState(initialImageError);
  const coversOn = useRealCoversEnabled();
  const showRealPoster = Boolean(coversOn && coverUrl && !hasImageError);

  // Compute deterministic seed from ID or Title
  const seed = hashString(id || title);
  const paletteIdx = seed % COVER_PALETTES.length;
  const patternIdx = (seed >>> 4) % 4;

  const palette = COVER_PALETTES[paletteIdx];

  const aspectClass =
    aspectRatio === "poster"
      ? "aspect-[2/3]"
      : aspectRatio === "wide"
        ? "aspect-[16/9]"
        : "aspect-square";

  const isXs = size === "xs";
  const isSm = size === "sm";
  const isLg = size === "lg";
  const initials = getTitleInitials(title);

  return (
    <div
      className={cn(
        "bg-surface-2 text-text border-border relative flex flex-col justify-between overflow-hidden rounded-xl border transition-all duration-300 select-none",
        aspectClass,
        className
      )}
      style={{
        background: showRealPoster ? undefined : palette.gradient,
        borderColor: showRealPoster ? undefined : palette.accentBorder,
      }}
    >
      {/* Subtle inner frame highlight */}
      <div className="ring-text/10 pointer-events-none absolute inset-0 z-10 rounded-xl ring-1 ring-inset" />

      {/* 1. Real Poster Image Layer (if available) */}
      {showRealPoster ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl!}
            alt={title}
            loading="lazy"
            onError={() => setHasImageError(true)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
          {/* Bottom vignette, only when text sits on the poster. Without
              text it just washes the image out (pale in light mode). */}
          {showDetails && (
            <div className="from-background/85 via-background/15 pointer-events-none absolute inset-0 bg-gradient-to-t to-transparent" />
          )}
        </>
      ) : (
        <>
          {/* 1b. Underlying SVG Geometric Texture fallback */}
          {renderPattern(patternIdx, palette.patternColor)}

          {/* 2. Radial Depth Lighting & Edge Softener */}
          <div className="from-surface/80 pointer-events-none absolute inset-0 bg-gradient-to-t via-transparent to-transparent" />
        </>
      )}

      {/* 3. Top Section: Type Badge */}
      <div className="relative z-20 flex items-start justify-between p-2 sm:p-2.5">
        {showTypeBadge && type && !isXs && (
          <TypeBadge type={type as MediaType} size="sm" />
        )}
        <div />
      </div>

      {/* 4. Center / Middle Graphic Identity: Initials + Title Fallback */}
      {!showRealPoster &&
        (isXs ? (
          <div className="relative z-20 flex flex-1 flex-col items-center justify-center gap-0.5 p-1 text-center">
            <span className="text-text font-mono text-xs font-bold tracking-wider">
              {initials}
            </span>
            {showDetails && (year || type) && (
              <span className="text-text-secondary truncate font-mono text-xs">
                {year || type}
              </span>
            )}
          </div>
        ) : isSm ? (
          <div className="relative z-20 flex flex-1 flex-col justify-between px-2.5 pb-2 text-left">
            <span className="border-border/80 bg-surface/80 text-text-secondary inline-flex w-fit items-center rounded-md border px-1.5 py-0.5 font-mono text-xs font-bold">
              {initials}
            </span>
            <h4 className="font-heading text-text line-clamp-2 text-xs leading-tight font-bold tracking-tight wrap-anywhere">
              {title}
            </h4>
          </div>
        ) : (
          <div className="relative z-20 flex flex-1 flex-col justify-end p-3 sm:p-3.5">
            <div className="mb-2 flex items-center gap-2">
              <span className="border-border/80 bg-surface/80 text-text inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-xs font-bold tracking-wider">
                {initials}
              </span>
              <div
                className="h-0.5 w-6 rounded-full"
                style={{ backgroundColor: palette.accentBar }}
              />
            </div>

            <h3
              className={cn(
                "font-heading text-text font-extrabold tracking-tight wrap-anywhere",
                isLg
                  ? "line-clamp-4 text-xl leading-tight sm:text-2xl"
                  : "line-clamp-3 text-xs leading-snug sm:text-sm"
              )}
            >
              {title}
            </h3>
          </div>
        ))}

      {/* Spacer if real poster is shown and no typography is in the center */}
      {showRealPoster && <div className="flex-1" />}

      {/* 5. Bottom Metadata Bar (Year & Format/Type) */}
      {showDetails && !isXs && !isSm && (year || format || type) && (
        <div className="border-border/80 bg-surface/80 text-text-secondary relative z-20 flex items-center justify-between gap-2 border-t px-2.5 py-1.5 font-mono text-xs backdrop-blur-xs sm:px-3.5">
          <span className="shrink-0">{year || "—"}</span>
          <span className="min-w-0 truncate tracking-wider uppercase">
            {format || type || "Title"}
          </span>
        </div>
      )}
    </div>
  );
}
