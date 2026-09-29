import React from "react";
import { AlertCircle } from "lucide-react";

export interface DevBannerProps {
  show: boolean;
  attribution?: string;
}

export function DevBanner({ show, attribution }: DevBannerProps) {
  if (!show) return null;

  return (
    <aside
      aria-label="Development Data Notice"
      className="bg-amber/10 border-amber/30 text-amber w-full border-b px-4 py-1.5 text-xs"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AlertCircle className="text-amber h-3.5 w-3.5 shrink-0" />
          <span>
            <strong className="font-semibold">
              Development Catalog Preview:
            </strong>{" "}
            Displaying development-only imported titles (
            <code>DEV_SHOW_UNPUBLISHED=true</code>).
          </span>
        </div>
        {attribution && (
          <span className="text-amber/80 hidden text-[11px] sm:inline">
            {attribution}
          </span>
        )}
      </div>
    </aside>
  );
}
