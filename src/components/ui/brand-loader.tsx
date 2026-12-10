import { BrandMark } from "@/components/ui/brand-mark";
import { cn } from "@/lib/utils";

export interface BrandLoaderProps {
  /** Visible caption under the mark. */
  label?: string;
  /** Fill the page area (route loading) or sit inline (panels, dialogs). */
  fullPage?: boolean;
  className?: string;
}

/**
 * Kanon Light loading indicator: the brand mark inside a spinning accent
 * ring. Motion stops under prefers-reduced-motion (global rule in
 * globals.css), leaving a static ring and mark.
 */
export function BrandLoader({
  label = "Loading",
  fullPage = false,
  className,
}: BrandLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-4",
        fullPage && "min-h-[60vh] w-full flex-1",
        className
      )}
    >
      <div className="relative h-24 w-24">
        <span
          aria-hidden="true"
          className="border-border absolute inset-0 rounded-full border-2"
        />
        <span
          aria-hidden="true"
          className="border-t-primary border-r-primary/40 absolute inset-0 animate-spin rounded-full border-2 border-transparent [animation-duration:1.1s]"
        />
        <span
          aria-hidden="true"
          className="bg-surface/80 glow-soft absolute inset-3 rounded-full"
        />
        <BrandMark
          size={44}
          aria-hidden="true"
          className="absolute inset-0 m-auto animate-pulse"
        />
      </div>
      <p className="text-muted text-xs font-semibold tracking-[0.2em] uppercase">
        {label}
        <span className="sr-only"> Kanon Light</span>
      </p>
    </div>
  );
}
