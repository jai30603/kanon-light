"use client";

import * as React from "react";
import { Globe, Tv, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PlatformFaviconProps {
  platformName: string;
  url: string;
  className?: string;
  fallbackType?: "anime" | "manga" | "web";
}

function getDomainFromUrl(url: string, platformName: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname) {
      return parsed.hostname.replace(/^www\./, "");
    }
  } catch {
    // Fallback based on known platform names
  }

  const name = platformName.toLowerCase();
  if (name.includes("crunchyroll")) return "crunchyroll.com";
  if (name.includes("netflix")) return "netflix.com";
  if (name.includes("hulu")) return "hulu.com";
  if (name.includes("disney")) return "disneyplus.com";
  if (name.includes("prime") || name.includes("amazon"))
    return "primevideo.com";
  if (name.includes("tubi")) return "tubitv.com";
  if (name.includes("aniplus")) return "aniplustv.com";
  if (name.includes("bahamut") || name.includes("gamer"))
    return "ani.gamer.com.tw";
  if (name.includes("bilibili")) return "bilibili.tv";
  if (name.includes("hidive")) return "hidive.com";
  if (name.includes("myanimelist") || name.includes("mal"))
    return "myanimelist.net";
  if (name.includes("mangadex")) return "mangadex.org";
  return "google.com";
}

export function PlatformFavicon({
  platformName,
  url,
  className,
  fallbackType = "anime",
}: PlatformFaviconProps) {
  const [hasError, setHasError] = React.useState(false);
  const domain = React.useMemo(
    () => getDomainFromUrl(url, platformName),
    [url, platformName]
  );
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;

  const renderFallbackIcon = () => {
    if (fallbackType === "manga") {
      return <BookOpen className="text-text-secondary h-3.5 w-3.5" />;
    }
    if (fallbackType === "anime") {
      return <Tv className="text-text-secondary h-3.5 w-3.5" />;
    }
    return <Globe className="text-text-secondary h-3.5 w-3.5" />;
  };

  return (
    <div
      className={cn(
        "border-border/70 bg-surface flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[4px] border shadow-xs",
        className
      )}
    >
      {!hasError ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={faviconUrl}
          alt={platformName}
          width={16}
          height={16}
          loading="lazy"
          className="h-4 w-4 object-contain"
          onError={() => setHasError(true)}
        />
      ) : (
        renderFallbackIcon()
      )}
    </div>
  );
}
