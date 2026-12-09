import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Horizontal, swipeable shelf of posters. Scroll-snaps on touch and keeps
 * native keyboard scrolling (it is a focusable region with a label).
 */
export function PosterRail({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        "focus-visible:ring-ring -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 focus:outline-none focus-visible:ring-2 sm:mx-0 sm:px-0",
        "[&>*]:w-[42vw] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[170px]",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Responsive poster grid for full pages. */
export function PosterGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6",
        className
      )}
    >
      {children}
    </div>
  );
}
