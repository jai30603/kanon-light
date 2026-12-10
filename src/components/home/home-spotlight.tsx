"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Crown } from "lucide-react";
import type { Title } from "@/lib/types";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { TypeBadge, RatingBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { cn, cleanSynopsis } from "@/lib/utils";

const AUTO_ADVANCE_MS = 8000;

export interface HomeSpotlightProps {
  items: Title[];
  /** Small label above the title, e.g. "Airing now". */
  label: string;
}

/** Spotlight carousel: one title at a time with a blurred cover backdrop. */
export function HomeSpotlight({ items, label }: HomeSpotlightProps) {
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const count = items.length;

  React.useEffect(() => {
    if (count < 2 || paused || reducedMotion) return;
    const timer = window.setInterval(
      () => setIndex((i) => (i + 1) % count),
      AUTO_ADVANCE_MS
    );
    return () => window.clearInterval(timer);
  }, [count, paused, reducedMotion]);

  if (count === 0) return null;
  const title = items[index % count];
  const go = (delta: number) => setIndex((i) => (i + delta + count) % count);
  const meta = [title.format, title.season ?? title.year]
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="border-border bg-surface relative isolate overflow-hidden rounded-[var(--radius-hero)] border"
    >
      {/* Blurred cover backdrop */}
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <GeneratedCover
          key={`bg-${title.id}`}
          id={title.id}
          title={title.title}
          type={title.type}
          coverUrl={title.coverImageUrl}
          aspectRatio="wide"
          showTypeBadge={false}
          showDetails={false}
          className="h-full w-full scale-110 rounded-none border-0 opacity-50 blur-2xl"
        />
        <div className="from-surface via-surface/85 to-surface/30 absolute inset-0 bg-gradient-to-r" />
        <div className="from-surface absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t to-transparent" />
      </div>

      <div
        aria-live={paused ? "polite" : "off"}
        className="grid min-h-[300px] grid-cols-1 items-center gap-6 p-6 sm:p-8 md:grid-cols-[1fr_auto]"
      >
        <div className="min-w-0 space-y-4">
          <span className="border-border-hover bg-background/60 text-accent-fg inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold">
            <Crown aria-hidden="true" className="h-3.5 w-3.5" />
            {label}
          </span>
          <div className="space-y-2">
            <h2 className="font-heading text-gradient-brand line-clamp-2 text-3xl leading-tight font-black tracking-tight sm:text-4xl">
              {title.title}
            </h2>
            <div className="text-text-secondary flex flex-wrap items-center gap-2 text-xs">
              <TypeBadge type={title.type} />
              <RatingBadge score={title.score} />
              {meta && <span>{meta}</span>}
              {title.genres.slice(0, 3).map((g) => (
                <span
                  key={g}
                  className="border-border bg-surface-2/70 rounded-full border px-2 py-0.5"
                >
                  {g}
                </span>
              ))}
            </div>
          </div>
          <p className="text-text-secondary line-clamp-3 max-w-2xl text-sm leading-relaxed">
            {cleanSynopsis(title.synopsis)}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="primary">
              <Link href={`/title/${title.slug}`}>
                View details
                <ArrowRight aria-hidden="true" className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/season">This season</Link>
            </Button>
          </div>
          {count > 1 && (
            <div className="flex items-center gap-3 pt-1">
              <div className="flex items-center gap-1.5">
                {items.map((t, i) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-label={`Show ${t.title}`}
                    aria-current={i === index}
                    onClick={() => setIndex(i)}
                    className="focus-visible:ring-ring flex h-6 items-center rounded-full focus:outline-none focus-visible:ring-2"
                  >
                    <span
                      className={cn(
                        "block h-1.5 rounded-full transition-all motion-reduce:transition-none",
                        i === index
                          ? "bg-accent-fg w-6"
                          : "bg-border-strong hover:bg-border-hover w-2.5"
                      )}
                    />
                  </button>
                ))}
              </div>
              <div className="ml-auto flex gap-2 md:ml-2">
                <button
                  type="button"
                  aria-label="Previous title"
                  onClick={() => go(-1)}
                  className="border-border bg-background/70 text-text hover:border-border-hover focus-visible:ring-ring flex h-9 w-9 items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2"
                >
                  <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next title"
                  onClick={() => go(1)}
                  className="border-border bg-background/70 text-text hover:border-border-hover focus-visible:ring-ring flex h-9 w-9 items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2"
                >
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        <Link
          href={`/title/${title.slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="hidden w-40 shrink-0 md:block lg:w-44"
        >
          <GeneratedCover
            key={`poster-${title.id}`}
            id={title.id}
            title={title.title}
            type={title.type}
            year={title.year}
            format={title.format}
            coverUrl={title.coverImageUrl}
            aspectRatio="poster"
            showTypeBadge={false}
            showDetails={false}
            className="glow-soft rounded-[var(--radius-poster)] shadow-lg"
          />
        </Link>
      </div>
    </section>
  );
}
