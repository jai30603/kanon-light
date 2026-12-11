import * as React from "react";
import Link from "next/link";
import { TrendingUp } from "lucide-react";
import type { Title } from "@/lib/types";
import { TypeBadge } from "@/components/ui/badge";
import { GeneratedCover } from "@/components/ui/generated-cover";
import {
  KanonScoreBadge,
  type VerdictCounts,
} from "@/components/title/kanon-score";
import { cn } from "@/lib/utils";
import { getHeroMeta, getTitleBreadcrumb } from "./hero-facts";
import { HeroMetaLine, TitleBreadcrumb } from "./title-hero-parts";

const TYPE_NAMES: Record<Title["type"], string> = {
  anime: "anime",
  manga: "manga",
  manhwa: "manhwa",
  novel: "novels",
};

/** Same slug rule the importer uses for genres (`generateSlug`). */
export function genreSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface TitleHeroProps {
  title: Title;
  counts: VerdictCounts;
  /** Show the real poster as a blurred backdrop (realCovers switch). */
  showCoverBackdrop: boolean;
  trendingRank: number | null;
  /** The interactive action row (client island). */
  actions: React.ReactNode;
  /** Studio pages to link from the meta line (studioPages switch). */
  studioLinks?: { slug: string; name: string }[];
  /** Optional line under the actions (e.g. favourited by people you follow). */
  footer?: React.ReactNode;
}

/** Title page hero: poster, title, facts, Kanon Score and actions. */
export function TitleHero({
  title,
  counts,
  showCoverBackdrop,
  trendingRank,
  actions,
  footer,
  studioLinks,
}: TitleHeroProps) {
  const meta = getHeroMeta(title);
  const backdrop = showCoverBackdrop ? title.coverImageUrl : null;
  return (
    <section
      aria-labelledby="title-heading"
      className="border-border relative overflow-hidden border-b"
    >
      {backdrop ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={backdrop}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-3xl"
        />
      ) : (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 bg-gradient-to-b opacity-50",
            title.backdropGradient
          )}
        />
      )}
      <div
        aria-hidden="true"
        className="from-background via-background/80 to-background/40 pointer-events-none absolute inset-0 bg-gradient-to-t"
      />

      <div className="relative mx-auto flex max-w-7xl items-end gap-8 px-6 pt-10 pb-8">
        <div className="border-glass-border w-48 shrink-0 overflow-hidden rounded-2xl border shadow-2xl">
          <GeneratedCover
            id={title.id}
            title={title.title}
            type={title.type}
            year={title.year}
            format={title.format}
            coverUrl={title.coverImageUrl}
            size="lg"
            aspectRatio="poster"
            showTypeBadge={false}
            showDetails={false}
            className="w-full"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-4">
          <TitleBreadcrumb items={getTitleBreadcrumb(title)} />
          <div>
            <h1
              id="title-heading"
              className="font-heading text-text text-4xl font-extrabold tracking-tight lg:text-5xl"
            >
              {title.title}
            </h1>
            {title.nativeTitle && title.nativeTitle !== title.title && (
              <p className="text-muted mt-1 text-sm">{title.nativeTitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/browse?type=${title.type}`}
              aria-label={`Browse all ${TYPE_NAMES[title.type]}`}
              className="focus-visible:ring-ring rounded-md transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2"
            >
              <TypeBadge type={title.type} size="default" />
            </Link>
            <HeroMetaLine
              meta={meta}
              links={Object.fromEntries(
                (studioLinks ?? []).map((s) => [s.name, `/studio/${s.slug}`])
              )}
            />
          </div>

          {title.genres && title.genres.length > 0 && (
            <ul aria-label="Genres" className="flex flex-wrap gap-1.5">
              {title.genres.map((g) => (
                <li key={g}>
                  <Link
                    href={`/browse?genre=${genreSlug(g)}`}
                    className="border-border-strong text-text-soft hover:border-border-hover hover:text-text focus-visible:ring-ring inline-flex rounded-full border px-3 py-1 text-xs transition-colors focus:outline-none focus-visible:ring-2"
                  >
                    {g}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {meta.isReleased && <KanonScoreBadge counts={counts} />}
            {trendingRank !== null && (
              <div className="glass flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 leading-tight">
                <TrendingUp
                  aria-hidden="true"
                  className="text-accent-fg h-4 w-4"
                />
                <span>
                  <span className="font-heading text-text block text-lg font-bold tabular-nums">
                    #{trendingRank}
                  </span>
                  <span className="text-text-secondary block text-[11px]">
                    Trending in {TYPE_NAMES[title.type]} this week
                  </span>
                </span>
              </div>
            )}
          </div>

          <div className="pt-1">{actions}</div>
          {footer}
        </div>
      </div>
    </section>
  );
}
