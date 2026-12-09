import Link from "next/link";
import type { Metadata } from "next";
import { CalendarDays, ChevronLeft, ChevronRight, Tv } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getAiringSchedule, getSeasonTitles } from "@/features/season/queries";
import {
  parseSeason,
  seasonLabel,
  seasonOf,
  shiftSeason,
} from "@/features/season/schedule";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { PosterGrid } from "@/components/platform/poster-rail";
import { PosterTile } from "@/components/platform/poster-tile";
import { AiringSchedule } from "@/components/season/airing-schedule";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Season hub — Kanon Light",
  description:
    "This season's anime and a weekly airing calendar in your time zone.",
};

const STATUS_LABEL: Record<string, string> = {
  watching: "Watching",
  completed: "Completed",
  plan_to: "Plan to watch",
  on_hold: "On hold",
  dropped: "Dropped",
};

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

  const prev = shiftSeason(chosen, -1);
  const next = shiftSeason(chosen, 1);
  const seasonHref = (s: { season: string; year: number }, v?: string) =>
    `/season?season=${s.season}&year=${s.year}${v ? `&view=${v}` : ""}`;

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-8 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <PageHeader
        icon={CalendarDays}
        eyebrow="Season hub"
        title={seasonLabel(chosen)}
        description="Everything airing this season, and a weekly calendar in your own time zone. Check in each episode from the title page."
        actions={
          <div className="flex items-center gap-1">
            <Link
              href={seasonHref(prev, "season")}
              aria-label={`Previous season: ${seasonLabel(prev)}`}
              className="border-border-strong hover:bg-surface-2 focus-visible:ring-ring flex min-h-11 min-w-11 items-center justify-center rounded-full border focus:outline-none focus-visible:ring-2"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </Link>
            {!isCurrent && (
              <Link
                href="/season"
                className="border-border-strong hover:bg-surface-2 text-text focus-visible:ring-ring flex min-h-11 items-center rounded-full border px-4 text-xs font-semibold focus:outline-none focus-visible:ring-2"
              >
                This season
              </Link>
            )}
            <Link
              href={seasonHref(next, "season")}
              aria-label={`Next season: ${seasonLabel(next)}`}
              className="border-border-strong hover:bg-surface-2 focus-visible:ring-ring flex min-h-11 min-w-11 items-center justify-center rounded-full border focus:outline-none focus-visible:ring-2"
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        }
      />

      {isCurrent && (
        <nav
          aria-label="Season views"
          className="glass flex w-fit gap-1 rounded-full border p-1"
        >
          {[
            { key: "schedule", label: "Airing calendar" },
            { key: "season", label: "All this season" },
          ].map((v) => (
            <Link
              key={v.key}
              href={
                v.key === "schedule" ? "/season" : seasonHref(chosen, "season")
              }
              aria-current={view === v.key ? "page" : undefined}
              className={cn(
                "focus-visible:ring-ring inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2",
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
            title="No airing schedule yet"
            description="The calendar fills in as the catalog importer records broadcast times."
          />
        ) : (
          <AiringSchedule items={schedule} />
        )
      ) : titles.length === 0 ? (
        <EmptyState
          icon={Tv}
          title={`Nothing listed for ${seasonLabel(chosen)}`}
          description="Try another season."
        />
      ) : (
        <PosterGrid>
          {titles.map((t) => (
            <PosterTile
              key={t.title.id}
              title={t.title}
              badge={
                t.viewerStatus ? (
                  <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-[10px] font-bold shadow-md">
                    {STATUS_LABEL[t.viewerStatus] ?? "In list"}
                  </span>
                ) : undefined
              }
              caption={
                <span className="tabular-nums">
                  {t.episodes
                    ? `${t.episodes} eps`
                    : t.airingStatus === "ongoing"
                      ? "Airing"
                      : "Episodes TBA"}
                  {t.verdicts > 0 ? ` · ${t.verdicts} verdicts` : ""}
                </span>
              }
            />
          ))}
        </PosterGrid>
      )}
    </div>
  );
}
