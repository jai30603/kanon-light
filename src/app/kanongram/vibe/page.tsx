import Link from "next/link";
import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import {
  getActiveVibes,
  getMoodCounts,
  getVibeTitles,
} from "@/features/vibe/queries";
import { VIBE_MOODS } from "@/features/vibe/moods";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { SectionHeading } from "@/components/platform/section-heading";
import { PosterTile } from "@/components/platform/poster-tile";
import { KanongramSpaces } from "@/components/kanongram/kanongram-spaces";
import { VibeComposer } from "@/components/vibe/vibe-composer";
import { VibeCard } from "@/components/vibe/vibe-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vibe — Kanongram",
  description: "What everyone is watching and feeling right now.",
  robots: { index: false, follow: false },
};

export default async function VibePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const features = await getPlatformFeatures();
  if (!features.vibe) return <FeatureOff name="Vibe" />;

  const sp = await searchParams;
  const moodParam = typeof sp.mood === "string" ? sp.mood : null;
  const mood = VIBE_MOODS.some((m) => m.key === moodParam) ? moodParam : null;

  const session = await getCurrentUser();
  const viewerId = session?.user.id ?? null;
  const viewerIsAdmin = session?.profile.role === "admin";

  const [vibes, titles, moodCounts] = await Promise.all([
    getActiveVibes(viewerId, { mood }),
    getVibeTitles(8),
    getMoodCounts(),
  ]);
  const own = viewerId
    ? ((mood
        ? (await getActiveVibes(viewerId, { limit: 1 })).find((v) => v.isViewer)
        : vibes.find((v) => v.isViewer)) ?? null)
    : null;

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-6 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <KanongramSpaces active="vibe" />
      <PageHeader
        icon={Sparkles}
        eyebrow="Kanongram Vibe"
        title="Watching right now"
        description="Share what you're into this moment. Vibes fade after a few hours, so it's always fresh."
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <main className="min-w-0 space-y-6">
          <nav
            aria-label="Filter by mood"
            className="flex scrollbar-none gap-2 overflow-x-auto overflow-y-hidden pb-1"
          >
            <Link
              href="/kanongram/vibe"
              aria-current={!mood ? "page" : undefined}
              className={cn(
                "focus-visible:ring-ring inline-flex min-h-[40px] shrink-0 items-center rounded-full border px-4 text-sm font-semibold focus:outline-none focus-visible:ring-2",
                !mood
                  ? "border-primary bg-accent-soft text-accent-fg"
                  : "border-border-strong text-text-secondary hover:text-text"
              )}
            >
              All
            </Link>
            {VIBE_MOODS.map((m) => (
              <Link
                key={m.key}
                href={`/kanongram/vibe?mood=${m.key}`}
                aria-current={mood === m.key ? "page" : undefined}
                className={cn(
                  "focus-visible:ring-ring inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold focus:outline-none focus-visible:ring-2",
                  mood === m.key
                    ? "border-primary bg-accent-soft text-accent-fg"
                    : "border-border-strong text-text-secondary hover:text-text"
                )}
              >
                <span aria-hidden="true">{m.emoji}</span>
                {m.label}
                {moodCounts[m.key] ? (
                  <span className="text-muted tabular-nums">
                    {moodCounts[m.key]}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>

          {vibes.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="It's quiet right now"
              description="Be the first to share a vibe."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {vibes.map((v) => (
                <VibeCard
                  key={v.userId}
                  vibe={v}
                  viewerIsAdmin={viewerIsAdmin}
                />
              ))}
            </div>
          )}

          {titles.length > 0 && (
            <section aria-labelledby="vibe-titles" className="space-y-3">
              <SectionHeading
                id="vibe-titles"
                eyebrow="Trending now"
                title="What people are vibing to"
              />
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-8">
                {titles.map((t) => (
                  <PosterTile
                    key={t.title.id}
                    title={t.title}
                    caption={`${t.vibing} vibing`}
                  />
                ))}
              </div>
            </section>
          )}
        </main>

        <aside className="space-y-4">
          {viewerId ? (
            <VibeComposer
              current={
                own
                  ? {
                      mood: own.mood,
                      note: own.note,
                      areaLabel: own.areaLabel,
                      title: own.title
                        ? {
                            id: own.title.id,
                            slug: own.title.slug,
                            title: own.title.title,
                            type: own.title.type,
                            year: own.title.year,
                            coverImageUrl: own.title.coverUrl,
                          }
                        : null,
                    }
                  : null
              }
            />
          ) : (
            <div className="glass space-y-3 rounded-[var(--radius-card)] border p-5">
              <h2 className="font-heading text-text text-lg font-bold">
                Share your vibe
              </h2>
              <p className="text-text-secondary text-sm">
                Log in to tell everyone what you&apos;re watching and how
                it&apos;s going.
              </p>
              <Button asChild className="rounded-full">
                <Link href="/login?next=/kanongram/vibe">Log in</Link>
              </Button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
