import type { Metadata } from "next";
import { Swords, Trophy } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getArenaChampions, getArenaPolls } from "@/features/arena/queries";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { SectionHeading } from "@/components/platform/section-heading";
import { PosterTile } from "@/components/platform/poster-tile";
import { KanongramSpaces } from "@/components/kanongram/kanongram-spaces";
import { PollCard } from "@/components/arena/poll-card";
import { CreatePollButton } from "@/components/arena/create-poll-dialog";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Arena — Kanongram",
  description: "Versus polls between titles, picked by the community.",
  robots: { index: false, follow: false },
};

const RULES = [
  "One vote per person. You can change it until the poll ends.",
  "Results show after you vote, or when the poll ends.",
  "Text only. Keep it about the shows, not the people.",
];

export default async function ArenaPage() {
  const features = await getPlatformFeatures();
  if (!features.arena) return <FeatureOff name="The Arena" />;

  const session = await getCurrentUser();
  const viewerId = session?.user.id ?? null;
  const viewerIsAdmin = session?.profile.role === "admin";

  const [polls, champions] = await Promise.all([
    getArenaPolls(viewerId, { limit: 40 }),
    getArenaChampions(6),
  ]);
  const openPolls = polls.filter((p) => !p.hasEnded);
  const ended = polls.filter((p) => p.hasEnded);
  const hero = openPolls[0] ?? null;
  const rest = openPolls.slice(1);

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-6 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <KanongramSpaces active="arena" />
      <PageHeader
        icon={Swords}
        eyebrow="Kanongram Arena"
        title="Pick a side"
        description="Versus polls between titles and hot questions from the community. Vote, see where everyone lands, and start your own."
        actions={<CreatePollButton />}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <main className="min-w-0 space-y-8">
          {hero ? (
            <section aria-labelledby="arena-featured" className="space-y-3">
              <SectionHeading
                id="arena-featured"
                eyebrow={hero.isFeatured ? "Featured" : "Latest"}
                title="Main event"
              />
              <PollCard poll={hero} viewerIsAdmin={viewerIsAdmin} hero />
            </section>
          ) : (
            <EmptyState
              icon={Swords}
              title="No polls yet"
              description="Start the first versus and get the Arena going."
            />
          )}

          {rest.length > 0 && (
            <section aria-labelledby="arena-more" className="space-y-3">
              <SectionHeading id="arena-more" title="More versus" />
              <div className="grid gap-4 md:grid-cols-2">
                {rest.map((p) => (
                  <PollCard key={p.id} poll={p} viewerIsAdmin={viewerIsAdmin} />
                ))}
              </div>
            </section>
          )}

          {ended.length > 0 && (
            <section aria-labelledby="arena-ended" className="space-y-3">
              <SectionHeading
                id="arena-ended"
                title="Recently decided"
                description="Final results from the past week."
              />
              <div className="grid gap-4 md:grid-cols-2">
                {ended.map((p) => (
                  <PollCard key={p.id} poll={p} viewerIsAdmin={viewerIsAdmin} />
                ))}
              </div>
            </section>
          )}
        </main>

        <aside className="space-y-6">
          <section
            aria-labelledby="arena-rules"
            className="glass rounded-[var(--radius-card)] border p-5"
          >
            <h2
              id="arena-rules"
              className="font-heading text-text text-base font-bold"
            >
              How the Arena works
            </h2>
            <ul className="text-text-secondary mt-3 space-y-2 text-sm">
              {RULES.map((r) => (
                <li key={r} className="flex gap-2">
                  <span
                    aria-hidden="true"
                    className="bg-accent-fg mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                  />
                  {r}
                </li>
              ))}
            </ul>
          </section>

          {champions.length > 0 && (
            <section
              aria-labelledby="arena-champions"
              className="glass rounded-[var(--radius-card)] border p-5"
            >
              <h2
                id="arena-champions"
                className="font-heading text-text flex items-center gap-2 text-base font-bold"
              >
                <Trophy aria-hidden="true" className="text-accent-fg h-4 w-4" />
                Arena champions
              </h2>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {champions.map((c) => (
                  <PosterTile
                    key={c.title.id}
                    title={c.title}
                    caption={`${c.wins} ${c.wins === 1 ? "win" : "wins"}`}
                  />
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
