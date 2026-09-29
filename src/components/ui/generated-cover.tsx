"use client";

import * as React from "react";
import { MediaType } from "@/lib/types";
import { TypeBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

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

/**
 * 12 Curated, Harmonious Dark/Cinematic Gradient Palettes
 * Using design token variables and dark surface blends
 */
const COVER_PALETTES = [
  {
    gradient:
      "radial-gradient(ellipse at 85% 15%, color-mix(in srgb, var(--brand-orange) 38%, transparent) 0%, transparent 65%), linear-gradient(145deg, #1c0f0a 0%, #0c0807 50%, #150906 100%)",
    accentBorder: "color-mix(in srgb, var(--brand-orange) 30%, var(--border))",
    patternColor: "rgba(255, 122, 26, 0.12)",
    textGlow: "rgba(255, 106, 26, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 15% 85%, color-mix(in srgb, var(--purple) 35%, transparent) 0%, transparent 65%), linear-gradient(145deg, #130f24 0%, #0a0814 50%, #170d2b 100%)",
    accentBorder: "color-mix(in srgb, var(--purple) 30%, var(--border))",
    patternColor: "rgba(139, 92, 246, 0.12)",
    textGlow: "rgba(139, 92, 246, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 85% 85%, color-mix(in srgb, var(--cyan) 32%, transparent) 0%, transparent 65%), linear-gradient(145deg, #071924 0%, #050e14 50%, #081d29 100%)",
    accentBorder: "color-mix(in srgb, var(--cyan) 30%, var(--border))",
    patternColor: "rgba(6, 182, 212, 0.12)",
    textGlow: "rgba(6, 182, 212, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 15% 15%, color-mix(in srgb, var(--amber) 34%, transparent) 0%, transparent 65%), linear-gradient(145deg, #1f1406 0%, #0f0b04 50%, #1a1106 100%)",
    accentBorder: "color-mix(in srgb, var(--amber) 30%, var(--border))",
    patternColor: "rgba(245, 158, 11, 0.12)",
    textGlow: "rgba(245, 158, 11, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 75% 25%, color-mix(in srgb, var(--rose) 35%, transparent) 0%, transparent 65%), linear-gradient(145deg, #240a14 0%, #12060b 50%, #1f0912 100%)",
    accentBorder: "color-mix(in srgb, var(--rose) 30%, var(--border))",
    patternColor: "rgba(244, 63, 94, 0.12)",
    textGlow: "rgba(244, 63, 94, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 25% 75%, color-mix(in srgb, var(--success) 30%, transparent) 0%, transparent 65%), linear-gradient(145deg, #071f13 0%, #04120b 50%, #082115 100%)",
    accentBorder: "color-mix(in srgb, var(--success) 30%, var(--border))",
    patternColor: "rgba(34, 197, 94, 0.12)",
    textGlow: "rgba(34, 197, 94, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 50% 10%, color-mix(in srgb, var(--purple) 28%, transparent) 0%, transparent 60%), radial-gradient(ellipse at 80% 90%, color-mix(in srgb, var(--cyan) 25%, transparent) 0%, transparent 60%), linear-gradient(145deg, #110d22 0%, #070a14 100%)",
    accentBorder: "color-mix(in srgb, var(--purple) 28%, var(--border))",
    patternColor: "rgba(139, 92, 246, 0.10)",
    textGlow: "rgba(139, 92, 246, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 20% 20%, color-mix(in srgb, var(--brand-red) 32%, transparent) 0%, transparent 60%), radial-gradient(ellipse at 90% 80%, color-mix(in srgb, var(--brand-orange) 28%, transparent) 0%, transparent 60%), linear-gradient(145deg, #1c0809 0%, #0d0607 100%)",
    accentBorder: "color-mix(in srgb, var(--brand-red) 30%, var(--border))",
    patternColor: "rgba(255, 61, 46, 0.12)",
    textGlow: "rgba(255, 61, 46, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 80% 20%, color-mix(in srgb, var(--cyan) 30%, transparent) 0%, transparent 60%), radial-gradient(ellipse at 20% 80%, color-mix(in srgb, var(--amber) 25%, transparent) 0%, transparent 60%), linear-gradient(145deg, #091a1e 0%, #070f14 100%)",
    accentBorder: "color-mix(in srgb, var(--cyan) 28%, var(--border))",
    patternColor: "rgba(6, 182, 212, 0.10)",
    textGlow: "rgba(6, 182, 212, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 70% 70%, color-mix(in srgb, var(--rose) 30%, transparent) 0%, transparent 60%), radial-gradient(ellipse at 30% 20%, color-mix(in srgb, var(--purple) 25%, transparent) 0%, transparent 60%), linear-gradient(145deg, #1c0b1e 0%, #0c0712 100%)",
    accentBorder: "color-mix(in srgb, var(--rose) 28%, var(--border))",
    patternColor: "rgba(244, 63, 94, 0.10)",
    textGlow: "rgba(244, 63, 94, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 15% 50%, color-mix(in srgb, var(--brand-orange) 32%, transparent) 0%, transparent 65%), linear-gradient(145deg, #1f1008 0%, #0f0704 60%, #140b07 100%)",
    accentBorder: "color-mix(in srgb, var(--brand-orange) 28%, var(--border))",
    patternColor: "rgba(255, 106, 26, 0.12)",
    textGlow: "rgba(255, 106, 26, 0.15)",
  },
  {
    gradient:
      "radial-gradient(ellipse at 85% 30%, color-mix(in srgb, var(--purple) 32%, transparent) 0%, transparent 60%), radial-gradient(ellipse at 15% 80%, color-mix(in srgb, var(--cyan) 25%, transparent) 0%, transparent 60%), linear-gradient(145deg, #130c24 0%, #070d17 100%)",
    accentBorder: "color-mix(in srgb, var(--cyan) 28%, var(--border))",
    patternColor: "rgba(6, 182, 212, 0.10)",
    textGlow: "rgba(139, 92, 246, 0.15)",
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
  className,
}: GeneratedCoverProps) {
  const [hasImageError, setHasImageError] = React.useState(false);
  const showRealPoster = Boolean(coverUrl && !hasImageError);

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

  // Size styling tokens
  const isXs = size === "xs";
  const isSm = size === "sm";
  const isLg = size === "lg";

  // Clean initials / short monogram for tiny covers
  const initials = title
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div
      className={cn(
        "bg-surface-2 relative flex flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border text-white transition-all duration-300 select-none",
        aspectClass,
        className
      )}
      style={{
        background: showRealPoster ? undefined : palette.gradient,
        borderColor: palette.accentBorder,
      }}
    >
      {/* 1. Real Poster Image Layer (if available) */}
      {showRealPoster ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl!}
            alt={title}
            loading="lazy"
            onError={() => setHasImageError(true)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          {/* Bottom vignette gradient for metadata legibility */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
        </>
      ) : (
        <>
          {/* 1b. Underlying SVG Geometric Texture fallback */}
          {renderPattern(patternIdx, palette.patternColor)}

          {/* 2. Radial Depth Lighting & Edge Softener */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
        </>
      )}

      {/* 3. Top Section: Type Badge (Fixed decoupled token colors) */}
      <div className="relative z-10 flex items-start justify-between p-2 sm:p-2.5">
        {showTypeBadge && type && !isXs && (
          <TypeBadge type={type as MediaType} size={isSm ? "sm" : "sm"} />
        )}
        <div />
      </div>

      {/* 4. Center / Middle Graphic Identity: Title Typography (Shown on fallback or large hero) */}
      {!showRealPoster &&
        (isXs ? (
          <div className="relative z-10 flex flex-1 items-center justify-center p-1 text-center font-mono text-[10px] font-bold tracking-wider text-white/90">
            {initials}
          </div>
        ) : isSm ? (
          <div className="relative z-10 flex flex-1 flex-col justify-center px-2 py-1 text-left">
            <h4 className="font-heading line-clamp-2 text-[11px] leading-tight font-bold tracking-tight text-white drop-shadow-md">
              {title}
            </h4>
          </div>
        ) : (
          <div className="relative z-10 flex flex-1 flex-col justify-end p-3 sm:p-3.5">
            {/* Subtle Decorative Category Accent Line */}
            <div
              className="mb-1.5 h-0.5 w-6 rounded-full"
              style={{
                backgroundColor: palette.patternColor.replace("0.1", "0.8"),
              }}
            />

            <h3
              className={cn(
                "font-heading font-extrabold tracking-tight text-white drop-shadow-md",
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

      {/* 5. Bottom Metadata Bar (Year & Format) */}
      {showDetails && !isXs && !isSm && (year || format) && (
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 bg-black/50 px-3 py-1.5 font-mono text-[10px] text-white/90 backdrop-blur-xs sm:px-3.5">
          <span>{year || "—"}</span>
          <span className="max-w-[120px] truncate tracking-wider text-white/70 uppercase">
            {format || type || "Title"}
          </span>
        </div>
      )}
    </div>
  );
}
