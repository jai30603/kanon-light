import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";

export function Footer() {
  return (
    <footer className="border-border bg-surface border-t py-8 print:hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" href="/" />
            <span className="text-muted hidden text-xs sm:inline">
              — Social anime, manga & manhwa platform
            </span>
          </div>

          <div className="text-text-secondary flex flex-col items-center gap-4 text-xs md:flex-row md:gap-6">
            <span className="text-muted text-[11px]">
              Data via Jikan / MyAnimeList (dev only)
            </span>
            <div className="flex items-center gap-4">
              <Link
                href="#"
                className="hover:text-accent-fg transition-colors focus:outline-none"
              >
                Privacy
              </Link>
              <Link
                href="#"
                className="hover:text-accent-fg transition-colors focus:outline-none"
              >
                Terms
              </Link>
              <span className="text-muted font-mono text-[11px]">
                Phase 3 Catalog
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
