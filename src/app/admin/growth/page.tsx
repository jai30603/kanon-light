import type { Metadata } from "next";
import { requireAdminPage } from "@/features/admin/require-admin-page";
import { queryRows } from "@/features/platform/run";
import {
  buildGrowthQuery,
  parseSignupSeries,
  type GrowthRow,
} from "@/features/admin/growth-sql";
import { logger } from "@/lib/logger";
import Link from "next/link";
import { listMostViewedTitles } from "@/features/catalog/queries";
import { TRENDING_WINDOW_DAYS } from "@/features/catalog/views-sql";
import { isPlatformFeatureOn } from "@/features/platform/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Growth — Kanon Light Admin",
};

async function loadGrowth(): Promise<GrowthRow | null> {
  try {
    const [row] = await queryRows<GrowthRow>(buildGrowthQuery());
    return row ?? null;
  } catch (err) {
    logger.warn("loadGrowth failed", { err });
    return null;
  }
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-border bg-surface rounded-[var(--radius-card)] border p-4">
      <p className="text-muted text-xs font-semibold tracking-wider uppercase">
        {label}
      </p>
      <p className="font-heading text-text mt-1 text-2xl font-bold tabular-nums">
        {value.toLocaleString("en-US")}
      </p>
    </div>
  );
}

export default async function AdminGrowthPage() {
  await requireAdminPage();
  const [row, viewTrendingOn] = await Promise.all([
    loadGrowth(),
    isPlatformFeatureOn("viewTrending"),
  ]);
  const mostViewed = viewTrendingOn ? await listMostViewedTitles(10) : [];

  if (!row) {
    return (
      <div className="space-y-2">
        <h1 className="font-heading text-text text-xl font-bold sm:text-2xl">
          Growth
        </h1>
        <p className="text-muted text-sm">
          Stats couldn&apos;t load right now. Try again in a minute.
        </p>
      </div>
    );
  }

  const n = (v: number) => Number(v) || 0;
  const series = parseSignupSeries(row.signups_by_day);
  const peak = Math.max(1, ...series.map((d) => d.n));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-text text-xl font-bold sm:text-2xl">
          Growth
        </h1>
        <p className="text-muted text-xs sm:text-sm">
          Counts only. &quot;Active&quot; means rated, reviewed or posted;
          suspended members are left out.
        </p>
      </div>

      <section
        aria-label="Members"
        className="grid grid-cols-2 gap-3 sm:grid-cols-5"
      >
        <Stat label="Members" value={n(row.members_total)} />
        <Stat label="New · 7 days" value={n(row.members_7d)} />
        <Stat label="New · 30 days" value={n(row.members_30d)} />
        <Stat label="Active · 7 days" value={n(row.active_7d)} />
        <Stat label="Active · 30 days" value={n(row.active_30d)} />
      </section>

      <section
        aria-labelledby="signups-heading"
        className="border-border bg-surface space-y-3 rounded-[var(--radius-card)] border p-5"
      >
        <h2 id="signups-heading" className="font-heading text-text font-bold">
          Sign-ups, last 14 days (UTC)
        </h2>
        <ol className="flex h-32 items-end gap-1.5">
          {series.map((d) => (
            <li
              key={d.day}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            >
              <span className="text-muted text-[10px] tabular-nums">{d.n}</span>
              <span
                aria-hidden="true"
                className="bg-gradient-brand w-full rounded-t-md"
                style={{ height: `${Math.max(4, (d.n / peak) * 100)}%` }}
              />
              <span className="sr-only">
                {d.day}: {d.n} sign-ups
              </span>
            </li>
          ))}
        </ol>
        <div className="text-muted flex justify-between text-[10px]">
          <span>{series[0]?.day}</span>
          <span>{series[series.length - 1]?.day}</span>
        </div>
      </section>

      <section aria-labelledby="content-heading" className="space-y-3">
        <h2 id="content-heading" className="font-heading text-text font-bold">
          Created in the last 7 days
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Ratings" value={n(row.ratings_7d)} />
          <Stat label="Reviews" value={n(row.reviews_7d)} />
          <Stat label="Posts" value={n(row.posts_7d)} />
          <Stat label="Episode check-ins" value={n(row.checkins_7d)} />
          <Stat label="Arena votes" value={n(row.arena_votes_7d)} />
          <Stat label="Club posts" value={n(row.club_posts_7d)} />
          <Stat label="Tier lists" value={n(row.tier_lists_7d)} />
        </div>
      </section>

      {viewTrendingOn && (
        <section aria-labelledby="views-heading" className="space-y-3">
          <h2 id="views-heading" className="font-heading text-text font-bold">
            Most viewed titles, last {TRENDING_WINDOW_DAYS} days
          </h2>
          {mostViewed.length === 0 ? (
            <p className="text-muted text-sm">
              No title views recorded yet. Views count once per browser per
              title per day.
            </p>
          ) : (
            <ol className="border-border bg-surface divide-border/60 divide-y rounded-[var(--radius-card)] border">
              {mostViewed.map(({ title, views }, i) => (
                <li
                  key={title.id}
                  className="flex items-center gap-3 px-4 py-2.5 text-sm"
                >
                  <span className="text-muted w-6 text-right tabular-nums">
                    {i + 1}
                  </span>
                  <Link
                    href={`/title/${title.slug}`}
                    className="text-text hover:text-accent-fg min-w-0 flex-1 truncate font-semibold"
                  >
                    {title.title}
                  </Link>
                  <span className="text-muted shrink-0 text-xs capitalize">
                    {title.type}
                  </span>
                  <span className="text-text w-16 shrink-0 text-right tabular-nums">
                    {views.toLocaleString("en-US")}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}
