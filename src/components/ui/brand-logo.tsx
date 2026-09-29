import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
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
  const markSizeClasses = {
    sm: "h-6 w-6 text-xs",
    md: "h-7 w-7 sm:h-8 sm:w-8 text-sm",
    lg: "h-11 w-11 text-lg",
  }[size];

  const kanonTextClasses = {
    sm: "text-sm font-extrabold tracking-wider",
    md: "text-base font-extrabold tracking-wider",
    lg: "text-2xl font-extrabold tracking-widest",
  }[size];

  const lightTextClasses = {
    sm: "text-sm font-extrabold tracking-wider",
    md: "text-base font-extrabold tracking-wider",
    lg: "text-2xl font-extrabold tracking-widest",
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
        {/* Logo Mark Slot (28-32px in header, larger in auth) */}
        <div
          className={cn(
            "bg-surface border-border text-text dark:bg-surface-2 relative flex shrink-0 items-center justify-center rounded-full border shadow-sm transition-transform group-hover:scale-105",
            markSizeClasses
          )}
        >
          {/* Subtle light-ray brand gradient highlight on mark */}
          <span
            className="absolute inset-0 rounded-full opacity-20"
            style={{ backgroundImage: "var(--brand-gradient)" }}
          />
          {/* Placeholder mark symbol */}
          <Sparkles className="text-brand-orange relative h-4 w-4" />
        </div>

        {/* Wordmark Treatment: KANON + LIGHT */}
        <div className="font-heading flex items-baseline select-none">
          <span className={cn("text-text", kanonTextClasses)}>KANON</span>
          <span
            className={cn(
              "ml-0.5 bg-clip-text text-transparent",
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
        <span className="text-muted font-heading mt-1.5 text-[10px] font-semibold tracking-[0.25em] uppercase select-none">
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
