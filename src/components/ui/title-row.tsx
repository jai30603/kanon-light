"use client";

import * as React from "react";
import { MockTitle } from "@/lib/mock/data";
import { TitleCard } from "@/components/ui/title-card";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TitleRowProps {
  title: string;
  subtitle?: string;
  items: MockTitle[];
  action?: React.ReactNode;
  className?: string;
}

export function TitleRow({
  title,
  subtitle,
  items,
  action,
  className,
}: TitleRowProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(true);

  const checkScroll = React.useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 10);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  }, []);

  React.useEffect(() => {
    checkScroll();
    window.addEventListener("resize", checkScroll);
    return () => window.removeEventListener("resize", checkScroll);
  }, [checkScroll]);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const { clientWidth } = scrollRef.current;
      const scrollAmount =
        direction === "left" ? -clientWidth * 0.75 : clientWidth * 0.75;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  return (
    <section className={cn("space-y-3", className)}>
      {/* Row Header */}
      <div className="flex items-end justify-between px-1">
        <div>
          <h2 className="font-heading text-text text-lg font-bold tracking-tight sm:text-xl">
            {title}
          </h2>
          {subtitle && (
            <p className="text-text-secondary mt-0.5 text-xs">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {action}
          <div className="hidden items-center gap-1 sm:flex">
            <button
              type="button"
              onClick={() => scroll("left")}
              disabled={!canScrollLeft}
              aria-label={`Scroll ${title} left`}
              className="border-border bg-surface-2 text-text-secondary hover:bg-elevated hover:text-text flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-button)] border transition-colors disabled:pointer-events-none disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scroll("right")}
              disabled={!canScrollRight}
              aria-label={`Scroll ${title} right`}
              className="border-border bg-surface-2 text-text-secondary hover:bg-elevated hover:text-text flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-button)] border transition-colors disabled:pointer-events-none disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Row Track */}
      <div
        ref={scrollRef}
        onScroll={checkScroll}
        className="flex snap-x snap-mandatory scrollbar-none gap-3 overflow-x-auto scroll-smooth pt-1 pb-3"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="w-[140px] shrink-0 snap-start sm:w-[170px] md:w-[185px]"
          >
            <TitleCard title={item} />
          </div>
        ))}
      </div>
    </section>
  );
}
