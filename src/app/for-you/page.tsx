import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Sparkles, Wand2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getForYou } from "@/features/discovery/queries";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { PosterTile } from "@/components/platform/poster-tile";
import { PosterGrid } from "@/components/platform/poster-rail";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "For You — Kanon Light",
  robots: { index: false, follow: false },
};

export default async function ForYouPage() {
  const session = await getCurrentUser();
  if (!session?.user) redirect("/login?next=%2Ffor-you");
  const features = await getPlatformFeatures();
  if (!features.forYou) return <FeatureOff name="For You" />;

  const items = await getForYou(session.user.id, 30);

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-8 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <PageHeader
        icon={Wand2}
        eyebrow="For You"
        title="Picked from your verdicts"
        description="Titles loved by members whose verdicts line up with yours, then favourites from the genres you rate highest. The more you rate, the sharper it gets."
        actions={
          features.onboarding ? (
            <Button asChild variant="secondary" className="rounded-full">
              <Link href="/welcome">Rate more titles</Link>
            </Button>
          ) : undefined
        }
      />
      {items.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Rate a few titles to get picks"
          description="Give at least three verdicts and we'll find members with matching taste."
          action={
            <Button asChild size="sm" className="rounded-full">
              <Link href={features.onboarding ? "/welcome" : "/browse"}>
                Start rating
              </Link>
            </Button>
          }
        />
      ) : (
        <PosterGrid>
          {items.map((item) => (
            <PosterTile
              key={item.title.id}
              title={item.title}
              caption={
                item.reason === "taste" ? (
                  <span className="text-accent-fg font-medium">
                    Loved by {item.recommenders}{" "}
                    {item.recommenders === 1 ? "person" : "people"} with your
                    taste
                  </span>
                ) : (
                  "From genres you rate highly"
                )
              }
            />
          ))}
        </PosterGrid>
      )}
    </div>
  );
}
