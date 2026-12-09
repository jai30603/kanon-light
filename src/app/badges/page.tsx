import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getCachedBadgesConfigSetting } from "@/features/admin/settings-query";
import { getUserBadges, type UserBadgeView } from "@/features/badges/queries";
import { evaluateBadgesForUser } from "@/features/badges/evaluate";
import {
  BADGE_DEFINITIONS,
  BADGE_KEYS,
  type BadgeKey,
} from "@/features/badges/definitions";
import { BadgesClientView, type BadgeItemView } from "./badges-client";
import { Award } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Badges · Kanon Light",
  description: "View and manage your milestone achievements.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function BadgesPage() {
  const session = await getCurrentUser();

  if (!session?.user) {
    redirect("/login?next=/badges");
  }

  const configRes = await getCachedBadgesConfigSetting();
  if (!configRes.success || !configRes.value.enabled) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-16 sm:px-6">
        <div className="glass mx-auto max-w-md space-y-4 rounded-[var(--radius-card)] border p-10 text-center shadow-[inset_0_1px_0_var(--glass-highlight)] shadow-xs">
          <div className="bg-surface-2 border-border/80 text-muted mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border">
            <Award className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-text text-xl font-bold">
              Badges aren&apos;t available yet
            </h1>
            <p className="text-text-secondary text-xs leading-relaxed">
              Milestone achievements are currently being configured and will be
              available soon.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/"
              className="text-accent-fg font-mono text-xs font-semibold hover:underline"
            >
              Return to Feed
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Evaluator wiring: safely evaluate badges for the logged in owner on page visit
  try {
    await evaluateBadgesForUser(session.user.id);
  } catch (err) {
    console.error("[Badges] Failed to evaluate badges on /badges load:", err);
  }

  const userBadges = await getUserBadges(session.user.id);
  const earnedMap = new Map<BadgeKey, UserBadgeView>();
  for (const b of userBadges) {
    earnedMap.set(b.key, b);
  }

  const disabledSet = new Set<string>(configRes.value.disabledKeys);
  const badges: BadgeItemView[] = [];

  for (const key of BADGE_KEYS) {
    if (disabledSet.has(key)) {
      continue;
    }
    const def = BADGE_DEFINITIONS[key];
    const earned = earnedMap.get(key);
    badges.push({
      ...def,
      isEarned: Boolean(earned),
      earnedAt: earned?.earnedAt ?? null,
      featuredPosition: earned?.featuredPosition ?? null,
    });
  }

  const initialFeaturedKeys = userBadges
    .filter(
      (b) => b.featuredPosition !== null && b.featuredPosition !== undefined
    )
    .sort((a, b) => (a.featuredPosition ?? 0) - (b.featuredPosition ?? 0))
    .map((b) => b.key);

  return (
    <BadgesClientView
      badges={badges}
      initialFeaturedKeys={initialFeaturedKeys}
      username={session.profile?.username || ""}
    />
  );
}
