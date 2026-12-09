import Link from "next/link";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";

export { BrandMark } from "./brand-mark";

export interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  withTagline?: boolean;
  href?: string;
  className?: string;
  markVariant?: "auto" | "dark" | "light" | "mono";
}

export function BrandLogo({
  size = "md",
  withTagline = false,
  href = "/",
  className,
  markVariant = "auto",
}: BrandLogoProps) {
  // Sizing definitions
  const pixelSizes = {
    sm: 24,
    md: 32,
    lg: 44,
  }[size];

  const markContainerClasses = {
    sm: "h-6 w-6",
    md: "h-8 w-8",
    lg: "h-11 w-11",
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
        {/* Official Brand Emblem */}
        <div
          className={cn(
            "relative flex shrink-0 items-center justify-center transition-transform duration-200 group-hover:scale-105",
            markContainerClasses
          )}
        >
          <BrandMark
            size={pixelSizes}
            variant={markVariant}
            className="h-full w-full object-contain"
          />
        </div>

        {/* Wordmark: KANON in text, LIGHT in the palette gradient */}
        <div className="font-heading flex items-baseline select-none">
          <span className={cn("text-text", kanonTextClasses)}>KANON</span>
          <span
            className={cn(
              "ml-1 font-black",
              markVariant === "auto" ? "text-gradient-brand" : "text-accent-fg",
              lightTextClasses
            )}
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
        className="group focus-visible:ring-ring inline-flex rounded-xl focus:outline-none focus-visible:ring-2"
        aria-label="Kanon Light Home"
      >
        {logoContent}
      </Link>
    );
  }

  return logoContent;
}
