import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  getCachedTasteCardConfigSetting,
  getCachedBadgesConfigSetting,
} from "@/features/admin/settings-query";
import { evaluateBadgesForUser } from "@/features/badges/evaluate";
import { getFeaturedBadges } from "@/features/badges/queries";
import { getTasteCardData } from "@/features/taste-card/queries";
import { TasteCardBuilder } from "@/features/taste-card/card-builder";
import { getSiteUrl } from "@/features/seo/rules";
import { Button } from "@/components/ui/button";
import { Sparkles, Compass, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Taste Card · Kanon Light",
  description: "Create and export a shareable card of your media taste.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function TasteCardPage() {
  const session = await getCurrentUser();

  if (!session?.user) {
    redirect("/login?returnTo=/card");
  }

  const configRes = await getCachedTasteCardConfigSetting();
  const config = configRes.value;

  if (!config.enabled) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <header className="border-border/40 space-y-2 border-b pb-5">
          <div className="flex items-center gap-2.5">
            <Sparkles
              className="text-accent-fg h-6 w-6 shrink-0"
              aria-hidden="true"
            />
            <h1 className="font-display text-text text-2xl font-bold tracking-tight sm:text-3xl">
              My Taste Card
            </h1>
          </div>
          <p className="text-text-secondary text-sm">
            Create and export a shareable graphic of your unique taste.
          </p>
        </header>

        <div
          data-testid="taste-card-disabled"
          className="bg-surface-2 border-border space-y-3 rounded-[var(--radius-card)] border p-6 text-center sm:p-8"
        >
          <h2 className="font-display text-text text-lg font-bold">
            Taste Cards are currently disabled
          </h2>
          <p className="text-text-secondary mx-auto max-w-md text-sm">
            The Taste Card generator is temporarily disabled. Please check back
            soon.
          </p>
        </div>
      </div>
    );
  }

  const data = await getTasteCardData(session.user.id);

  if (!data) {
    redirect("/browse");
  }

  if (data.totalRatings < config.minRatings) {
    const needed = config.minRatings - data.totalRatings;
    const progressPct = Math.min(
      100,
      Math.max(0, Math.round((data.totalRatings / config.minRatings) * 100))
    );

    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <header className="border-border/40 space-y-2 border-b pb-5">
          <div className="flex items-center gap-2.5">
            <Sparkles
              className="text-accent-fg h-6 w-6 shrink-0"
              aria-hidden="true"
            />
            <h1 className="font-display text-text text-2xl font-bold tracking-tight sm:text-3xl">
              My Taste Card
            </h1>
          </div>
          <p className="text-text-secondary text-sm">
            Create and export a shareable graphic of your unique taste.
          </p>
        </header>

        <div
          data-testid="taste-card-locked"
          className="bg-surface-2 border-border space-y-5 rounded-[var(--radius-card)] border p-6 text-center sm:p-8"
        >
          <div className="bg-surface border-border mx-auto flex h-12 w-12 items-center justify-center rounded-full border">
            <Sparkles className="text-accent-fg h-6 w-6" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-text text-xl font-bold">
              Rate at least {config.minRatings} titles to unlock your Taste Card
            </h2>
            <p className="text-text-secondary mx-auto max-w-md text-sm">
              You&apos;ve rated {data.totalRatings} so far. Rate {needed} more{" "}
              {needed === 1 ? "title" : "titles"} to unlock your card.
            </p>
          </div>

          <div className="mx-auto max-w-xs space-y-1.5">
            <div className="text-muted flex justify-between text-xs tabular-nums">
              <span>{data.totalRatings} rated</span>
              <span>{config.minRatings} needed</span>
            </div>
            <div className="bg-surface h-2 w-full overflow-hidden rounded-full">
              <div
                className="bg-primary h-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="pt-2">
            <Button
              asChild
              variant="default"
              size="sm"
              className="gap-2 rounded-full"
            >
              <Link href="/browse">
                <Compass className="h-4 w-4" />
                <span>Browse Titles</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const siteUrl = getSiteUrl();

  let badgesDisabledHint: string | null = null;
  try {
    const badgesConfigRes = await getCachedBadgesConfigSetting();
    if (!badgesConfigRes.success || !badgesConfigRes.value.enabled) {
      badgesDisabledHint = "Badges aren't available yet";
      data.featuredBadges = [];
    } else {
      // Lazy evaluation on owner visit
      try {
        await evaluateBadgesForUser(session.user.id);
      } catch (err) {
        console.error("[TasteCard] Badges evaluation failed on /card:", err);
      }

      const badges = await getFeaturedBadges(session.user.id);
      data.featuredBadges = badges.slice(0, 3).map((b) => ({
        key: b.key,
        name: b.name,
        icon: b.icon,
      }));

      if (data.featuredBadges.length === 0) {
        badgesDisabledHint = "Earn and feature badges first";
      }
    }
  } catch (err) {
    console.error("[TasteCard] Badges check failed:", err);
    badgesDisabledHint = "Badges aren't available yet";
    data.featuredBadges = [];
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="border-border/40 flex flex-col justify-between gap-4 border-b pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Sparkles
              className="text-accent-fg h-6 w-6 shrink-0"
              aria-hidden="true"
            />
            <h1 className="font-display text-text text-2xl font-bold tracking-tight sm:text-3xl">
              My Taste Card
            </h1>
          </div>
          <p className="text-text-secondary text-sm">
            Design and download a personalized image of your taste to share
            anywhere.
          </p>
        </div>

        {/* Friendly Privacy Note */}
        <div className="border-border/60 bg-surface-2/60 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs">
          <ShieldCheck className="text-accent-fg h-4 w-4 shrink-0" />
          <span className="text-muted">
            Only you see this page. The image you download is yours to share;
            nothing is stored on the server.
          </span>
        </div>
      </header>

      <main data-testid="taste-card-unlocked">
        <TasteCardBuilder
          data={data}
          siteUrl={siteUrl}
          publicPageEnabled={config.publicPageEnabled}
          isAccountPublic={!session.profile.isPrivate}
          searchIndexingOptOut={session.profile.searchIndexingOptOut ?? false}
          badgesDisabledHint={badgesDisabledHint}
        />
      </main>
    </div>
  );
}
