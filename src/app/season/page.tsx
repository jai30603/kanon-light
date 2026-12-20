import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft, ChevronRight, Tv } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getInterestStates } from "@/features/interest/queries";
import { getAiringSchedule, getSeasonTitles } from "@/features/season/queries";
import {
  parseSeason,
  seasonLabel,
  seasonOf,
  shiftSeason,
} from "@/features/season/schedule";
import { FeatureOff } from "@/components/platform/feature-off";
import { AiringWeek } from "@/components/season/airing-week";
import { SeasonBrowser } from "@/components/season/season-browser";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Season hub — Kanon Light",
  description:
    "This season's anime and a weekly airing calendar in your time zone.",
};

const navButton =
  "border-border-strong bg-surface text-text-secondary hover:border-border-hover hover:text-text focus-visible:ring-ring inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 sm:px-4";

export default async function SeasonPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const features = await getPlatformFeatures();
  if (!features.seasonHub) return <FeatureOff name="The season hub" />;

  const sp = await searchParams;
  const current = seasonOf(new Date());
  const chosen = parseSeason(sp.season, sp.year, current);
  const isCurrent =
    chosen.season === current.season && chosen.year === current.year;
  const view = isCurrent && sp.view !== "season" ? "schedule" : "season";
  const session = await getCurrentUser();
  const viewerId = session?.user.id ?? null;

  const [titles, schedule] = await Promise.all([
    view === "season"
      ? getSeasonTitles(chosen.season, chosen.year, viewerId)
      : Promise.resolve([]),
    view === "schedule" ? getAiringSchedule(viewerId) : Promise.resolve([]),
  ]);
  const interest = features.interestFire
    ? await getInterestStates(
        titles
          .filter((t) => t.airingStatus === "upcoming")
          .map((t) => t.title.id),
        viewerId
      )
    : null;

  const prev = shiftSeason(chosen, -1);
  const next = shiftSeason(chosen, 1);
  const seasonHref = (s: { season: string; year: number }) =>
    `/season?season=${s.season}&year=${s.year}&view=season`;

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-6 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 className="font-heading text-text text-3xl font-black tracking-tight sm:text-4xl">
          {seasonLabel(chosen)}
        </h1>
        <nav aria-label="Change season" className="flex items-center gap-2">
          <Link
            href={seasonHref(prev)}
            aria-label={`Previous season: ${seasonLabel(prev)}`}
            className={navButton}
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            <span className="hidden sm:inline">{seasonLabel(prev)}</span>
          </Link>
          {!isCurrent && (
            <Link href="/season" className={cn(navButton, "px-4")}>
              This season
            </Link>
          )}
          <Link
            href={seasonHref(next)}
            aria-label={`Next season: ${seasonLabel(next)}`}
            className={navButton}
          >
            <span className="hidden sm:inline">{seasonLabel(next)}</span>
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </nav>
      </header>

      {isCurrent && (
        <nav
          aria-label="Season views"
          className="glass flex w-full gap-1 rounded-full border p-1 sm:w-fit"
        >
          {[
            { key: "schedule", label: "Airing this week", href: "/season" },
            { key: "season", label: "All shows", href: seasonHref(chosen) },
          ].map((v) => (
            <Link
              key={v.key}
              href={v.href}
              aria-current={view === v.key ? "page" : undefined}
              className={cn(
                "focus-visible:ring-ring inline-flex min-h-11 flex-1 items-center justify-center rounded-full px-5 text-sm font-semibold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2",
                view === v.key
                  ? "bg-primary text-primary-foreground"
                  : "text-text-secondary hover:bg-surface-2 hover:text-text"
              )}
            >
              {v.label}
            </Link>
          ))}
        </nav>
      )}

      {view === "schedule" ? (
        schedule.length === 0 ? (
          <EmptyState
            icon={Tv}
            title="No airing times yet"
            description="Broadcast times show up here once they are known. Until then, look through all shows this season."
          />
        ) : (
          <AiringWeek items={schedule} />
        )
      ) : titles.length === 0 ? (
        <EmptyState
          icon={Tv}
          title={`Nothing listed for ${seasonLabel(chosen)}`}
          description="Try another season."
        />
      ) : (
        <SeasonBrowser
          key={`${chosen.season}-${chosen.year}`}
          shows={titles}
          interest={interest}
        />
      )}
    </div>
  );
}
