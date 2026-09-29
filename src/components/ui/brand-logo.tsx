import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  withTagline?: boolean;
  href?: string;
  className?: string;
}

export function BrandLogo({
  size = "md",
  withTagline = false,
  href = "/",
  className,
}: BrandLogoProps) {
  // Sizing definitions
  const markDimensions = {
    sm: "h-6 w-6",
    md: "h-7 w-7 sm:h-8 sm:w-8",
    lg: "h-10 w-10",
  }[size];

  const kanonTextClasses = {
    sm: "text-sm font-extrabold tracking-[0.14em]",
    md: "text-base sm:text-lg font-extrabold tracking-[0.15em]",
    lg: "text-2xl sm:text-3xl font-extrabold tracking-[0.16em]",
  }[size];

  const lightTextClasses = {
    sm: "text-sm font-black tracking-[0.14em]",
    md: "text-base sm:text-lg font-black tracking-[0.15em]",
    lg: "text-2xl sm:text-3xl font-black tracking-[0.16em]",
  }[size];

  const logoContent = (
    <div
      className={cn(
        "flex flex-col",
        withTagline ? "items-center text-center" : "items-start",
        className
      )}
    >
      <div className="flex items-center gap-2.5">
        {/* Geometric Mark (Clean layered prism with brand gradient) */}
        <div
          className={cn(
            "relative flex shrink-0 items-center justify-center transition-transform duration-200 group-hover:scale-105",
            markDimensions
          )}
        >
          <svg
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-full w-full drop-shadow-sm"
          >
            <defs>
              <linearGradient
                id="brand-logo-grad-1"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#FF7A1A" />
                <stop offset="100%" stopColor="#FF3D2E" />
              </linearGradient>
              <linearGradient
                id="brand-logo-grad-2"
                x1="100%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#FF3D2E" />
                <stop offset="100%" stopColor="#FF6A1A" />
              </linearGradient>
            </defs>

            {/* Background faceted polygon */}
            <rect
              x="3"
              y="3"
              width="26"
              height="26"
              rx="6"
              className="fill-surface stroke-border"
              strokeWidth="1.5"
            />

            {/* Geometric Light Prisms / Stylized K-Facet Rays */}
            <path
              d="M10 8V24L15 24V17.5L20.5 24H24.5L18 16L24 8H20L15 14.5V8H10Z"
              fill="url(#brand-logo-grad-1)"
            />

            {/* Upper Right Corner Light Ray Flare Accent */}
            <circle
              cx="22"
              cy="10"
              r="2"
              fill="url(#brand-logo-grad-2)"
              opacity="0.9"
            />
          </svg>
        </div>

        {/* Wordmark Treatment: KANON + LIGHT */}
        <div className="font-heading flex items-baseline select-none">
          <span className={cn("text-text", kanonTextClasses)}>KANON</span>
          <span
            className={cn(
              "ml-1 bg-clip-text text-transparent",
              lightTextClasses
            )}
            style={{
              backgroundImage: "var(--brand-gradient)",
            }}
          >
            LIGHT
          </span>
        </div>
      </div>

      {/* Brand Tagline (Auth pages only) */}
      {withTagline && (
        <span className="text-muted font-heading mt-2 text-[10px] font-bold tracking-[0.28em] uppercase select-none">
          Brighter Together
        </span>
      )}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="group focus-visible:ring-primary inline-flex rounded focus:outline-none focus-visible:ring-1"
        aria-label="Kanon Light Home"
      >
        {logoContent}
      </Link>
    );
  }

  return logoContent;
}
