import Link from "next/link";
import type { Metadata } from "next";
import { BarChart3, Crown, Trophy } from "lucide-react";
import { getPlatformFeatures } from "@/features/platform/config";
import { getChart, type ChartEntry } from "@/features/discovery/queries";
import type { ChartWindow } from "@/features/discovery/sql";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { EmptyState } from "@/components/ui/empty-state";
import type { MediaType } from "@/lib/types";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kanon Charts — Kanon Light",
  description:
    "The titles the community rates highest this week, this month and of all time.",
};

const WINDOWS: { key: ChartWindow; label: string }[] = [
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "all", label: "All time" },
];
const TYPES: { key: MediaType | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "anime", label: "Anime" },
  { key: "manga", label: "Manga" },
  { key: "manhwa", label: "Manhwa" },
  { key: "novel", label: "Novels" },
];

function parseWindow(v: unknown): ChartWindow {
  return v === "month" || v === "all" ? v : "week";
}
function parseType(v: unknown): MediaType | undefined {
  return v === "anime" || v === "manga" || v === "manhwa" || v === "novel"
    ? v
    : undefined;
}
function href(window: ChartWindow, type?: MediaType) {
  const sp = new URLSearchParams();
  if (window !== "week") sp.set("window", window);
  if (type) sp.set("type", type);
  const q = sp.toString();
  return q ? `/charts?${q}` : "/charts";
}

function Pill({
  active,
  href: to,
  children,
}: {
  active: boolean;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-visible:ring-ring inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2",
        active
          ? "bg-primary text-primary-foreground"
          : "text-text-secondary hover:bg-surface-2 hover:text-text"
      )}
    >
      {children}
    </Link>
  );
}

function ScoreLine({ entry }: { entry: ChartEntry }) {
  const loved =
    entry.votes > 0 ? Math.round((entry.topVotes / entry.votes) * 100) : 0;
  return (
    <span className="tabular-nums">
      <span className="text-text font-bold">{entry.score.toFixed(1)}</span>
      <span className="text-muted">
        {" "}
        · {entry.votes} verdicts · {loved}% Masterpiece+
      </span>
    </span>
  );
}

export default async function ChartsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const features = await getPlatformFeatures();
  if (!features.charts) return <FeatureOff name="Kanon Charts" />;

  const sp = await searchParams;
  const window = parseWindow(sp.window);
  const type = parseType(sp.type);
  const entries = await getChart(window, type, 50);
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-8 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <PageHeader
        icon={BarChart3}
        eyebrow="Kanon Charts"
        title="What the community rates highest"
        description="Ranked from real verdicts with a confidence adjustment, so a handful of votes can't top the chart."
      />

      <nav
        aria-label="Chart filters"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="glass flex w-fit gap-1 rounded-full border p-1">
          {WINDOWS.map((w) => (
            <Pill
              key={w.key}
              active={w.key === window}
              href={href(w.key, type)}
            >
              {w.label}
            </Pill>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {TYPES.map((t) => (
            <Pill
              key={t.key}
              active={(t.key === "all" && !type) || t.key === type}
              href={href(window, t.key === "all" ? undefined : t.key)}
            >
              {t.label}
            </Pill>
          ))}
        </div>
      </nav>

      {entries.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="Not enough verdicts yet"
          description="Charts fill up as members rate titles. Try All time, or rate a few titles yourself."
        />
      ) : (
        <>
          <section
            aria-label="Top three"
            className="grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            {podium.map((e) => (
              <Link
                key={e.title.id}
                href={`/title/${e.title.slug}`}
                className={cn(
                  "group glass focus-visible:ring-ring relative flex items-center gap-4 overflow-hidden rounded-[var(--radius-card)] border p-4 transition-colors focus:outline-none focus-visible:ring-2",
                  e.rank === 1 && "glow-soft border-border-hover"
                )}
              >
                <span
                  aria-hidden="true"
                  className="font-heading text-gradient-brand absolute -right-2 -bottom-6 text-[110px] leading-none font-black opacity-25"
                >
                  {e.rank}
                </span>
                <div className="w-20 shrink-0">
                  <GeneratedCover
                    id={e.title.id}
                    title={e.title.title}
                    type={e.title.type}
                    year={e.title.year}
                    coverUrl={e.title.coverUrl}
                    size="responsive"
                  />
                </div>
                <div className="relative min-w-0 space-y-1">
                  <span className="text-accent-fg inline-flex items-center gap-1 text-xs font-bold tracking-widest uppercase">
                    {e.rank === 1 && (
                      <Crown aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                    No. {e.rank}
                  </span>
                  <p className="font-heading text-text group-hover:text-accent-fg line-clamp-2 text-base font-bold transition-colors">
                    {e.title.title}
                  </p>
                  <p className="text-xs">
                    <ScoreLine entry={e} />
                  </p>
                </div>
              </Link>
            ))}
          </section>

          {rest.length > 0 && (
            <ol
              aria-label="Ranks 4 and below"
              className="glass divide-border divide-y overflow-hidden rounded-[var(--radius-card)] border"
            >
              {rest.map((e) => (
                <li key={e.title.id}>
                  <Link
                    href={`/title/${e.title.slug}`}
                    className="group hover:bg-surface-2 focus-visible:ring-ring flex items-center gap-4 px-4 py-3 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset"
                  >
                    <span className="font-heading text-text-secondary w-8 shrink-0 text-right text-lg font-black tabular-nums">
                      {e.rank}
                    </span>
                    <div className="w-11 shrink-0">
                      <GeneratedCover
                        id={e.title.id}
                        title={e.title.title}
                        type={e.title.type}
                        coverUrl={e.title.coverUrl}
                        size="responsive"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-text group-hover:text-accent-fg truncate text-sm font-semibold transition-colors">
                        {e.title.title}
                      </p>
                      <p className="text-muted text-xs capitalize">
                        {[e.title.type, e.title.year]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <p className="hidden shrink-0 text-xs sm:block">
                      <ScoreLine entry={e} />
                    </p>
                    <p className="text-text shrink-0 text-sm font-bold tabular-nums sm:hidden">
                      {e.score.toFixed(1)}
                    </p>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
