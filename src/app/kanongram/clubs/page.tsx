import type { Metadata } from "next";
import { Search, Users2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getClubs } from "@/features/clubs/queries";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { SectionHeading } from "@/components/platform/section-heading";
import { KanongramSpaces } from "@/components/kanongram/kanongram-spaces";
import { ClubCard } from "@/components/clubs/club-card";
import { CreateClubButton } from "@/components/clubs/create-club-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Clubs — Kanongram",
  description: "Fan clubs for every show, genre and vibe.",
};

export default async function ClubsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const features = await getPlatformFeatures();
  if (!features.clubs) return <FeatureOff name="Clubs" />;

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const session = await getCurrentUser();
  const viewerId = session?.user.id ?? null;

  const [mine, discover] = await Promise.all([
    viewerId && !q
      ? getClubs(viewerId, { mineOnly: true, limit: 24 })
      : Promise.resolve([]),
    getClubs(viewerId, { search: q || null, limit: 48 }),
  ]);
  const discoverOnly = q ? discover : discover.filter((c) => !c.viewerRole);

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-6 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <KanongramSpaces active="clubs" />
      <PageHeader
        icon={Users2}
        eyebrow="Kanongram Clubs"
        title="Find your people"
        description="Public clubs for a single show, a genre or a whole mood. Join to post, reply and help keep things on topic."
        actions={<CreateClubButton />}
      />

      <form
        action="/kanongram/clubs"
        role="search"
        className="flex max-w-xl gap-2"
      >
        <label htmlFor="club-search" className="sr-only">
          Search clubs
        </label>
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          />
          <Input
            id="club-search"
            name="q"
            defaultValue={q}
            placeholder="Search clubs"
            className="pl-9 text-base sm:text-sm"
          />
        </div>
        <Button type="submit" variant="secondary" className="rounded-full">
          Search
        </Button>
      </form>

      {mine.length > 0 && (
        <section aria-labelledby="clubs-mine" className="space-y-3">
          <SectionHeading id="clubs-mine" title="Your clubs" />
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {mine.map((c) => (
              <ClubCard key={c.id} club={c} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="clubs-discover" className="space-y-3">
        <SectionHeading
          id="clubs-discover"
          title={q ? `Results for "${q}"` : "Discover clubs"}
        />
        {discoverOnly.length === 0 ? (
          <EmptyState
            icon={Users2}
            title={q ? "No clubs match that" : "No clubs yet"}
            description={
              q
                ? "Try another word, or start the club yourself."
                : "Start the first one for your favourite show."
            }
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {discoverOnly.map((c) => (
              <ClubCard key={c.id} club={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
