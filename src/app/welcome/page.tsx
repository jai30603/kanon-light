import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PartyPopper } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getOnboardingState } from "@/features/discovery/queries";
import { getUnratedTitlesForViewer } from "@/features/taste/queries";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { RatingPicker } from "@/components/taste/rating-picker";
import { WelcomeFinish } from "@/components/discovery/welcome-finish";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Welcome — Kanon Light",
  robots: { index: false, follow: false },
};

/** Verdicts that make For You and Taste Circle useful straight away. */
const GOAL = 10;

export default async function WelcomePage() {
  const session = await getCurrentUser();
  if (!session?.user) redirect("/login?next=%2Fwelcome");
  const features = await getPlatformFeatures();
  if (!features.onboarding) return <FeatureOff name="The welcome quiz" />;

  const [state, titles] = await Promise.all([
    getOnboardingState(session.user.id),
    getUnratedTitlesForViewer(session.user.id, { limit: 24 }),
  ]);
  const done = Math.min(state.ratings, GOAL);
  const pct = Math.round((done / GOAL) * 100);
  const ready = state.ratings >= GOAL;

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-8 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <PageHeader
        icon={PartyPopper}
        eyebrow="Welcome to Kanon Light"
        title="Tell us what you've seen"
        description={`Give a verdict to anything you've watched or read. ${GOAL} verdicts unlock personal picks and your Taste Circle. Skip anything you haven't seen.`}
        actions={
          <WelcomeFinish
            next={features.forYou ? "/for-you" : "/"}
            ready={ready}
          />
        }
      />

      <div className="glass sticky top-20 z-10 space-y-2 rounded-[var(--radius-card)] border p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-text font-semibold">
            {ready ? "You're all set" : `${done} of ${GOAL} verdicts`}
          </span>
          <span className="text-muted tabular-nums">{pct}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={GOAL}
          aria-valuenow={done}
          aria-label="Welcome quiz progress"
          className="bg-surface-2 h-2 overflow-hidden rounded-full"
        >
          <div
            className="bg-gradient-brand h-full rounded-full transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <RatingPicker titles={titles} />
    </div>
  );
}
