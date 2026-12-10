import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import {
  inviteState,
  invitePath,
  isValidInviteUsername,
} from "@/features/invites/rules";
import {
  getInviteTarget,
  getViewerTasteGate,
} from "@/features/invites/queries";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "You're invited — Kanon Light",
  description: "Compare your anime and manga taste on Kanon Light.",
  robots: { index: false, follow: false },
};

export default async function JoinPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const features = await getPlatformFeatures();
  if (!features.invites) notFound();
  const { username: raw } = await params;
  const username = decodeURIComponent(raw).toLowerCase();
  if (!isValidInviteUsername(username)) notFound();

  const target = await getInviteTarget(username);
  if (!target) notFound();

  const session = await getCurrentUser();
  const viewerId = session?.user.id ?? null;
  const gate = viewerId
    ? await getViewerTasteGate(viewerId)
    : { tasteEnabled: true, viewerOptedOut: false, ratedCount: 0, gate: 5 };
  const state = inviteState({ viewerId, targetId: target.id, ...gate });
  const name = target.displayName || `@${target.username}`;
  const back = encodeURIComponent(invitePath(target.username));
  const left = Math.max(0, gate.gate - gate.ratedCount);

  return (
    <div className="animate-fade-up mx-auto flex max-w-xl flex-col items-center gap-6 px-4 py-16 text-center">
      <div className="relative">
        <div
          aria-hidden="true"
          className="bg-gradient-brand absolute inset-0 -z-10 scale-150 rounded-full opacity-25 blur-2xl"
        />
        <UserAvatar
          username={target.username}
          avatarColor={target.avatarColor}
          size="lg"
          className="h-20 w-20 text-2xl"
        />
      </div>
      <div className="space-y-2">
        <span className="eyebrow">Taste invite</span>
        <h1 className="font-heading text-text text-3xl font-black tracking-tight">
          {name} wants to compare taste with you
        </h1>
        <p className="text-text-secondary text-sm">
          Rate a few anime, manga or manhwa you know, and Kanon Light shows how
          close your taste is, where you agree and where you clash.
          {target.ratedCount > 0 &&
            ` ${name} has rated ${target.ratedCount} titles so far.`}
        </p>
      </div>

      {state === "guest" && (
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild size="lg" className="rounded-full">
            <Link href={`/signup?next=${back}`}>Sign up free</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="rounded-full"
          >
            <Link href={`/login?next=${back}`}>Log in</Link>
          </Button>
        </div>
      )}
      {state === "self" && (
        <p className="glass text-text-secondary rounded-[var(--radius-card)] border p-4 text-sm">
          This is your own invite page. Share it from{" "}
          <Link href="/invite" className="text-accent-fg font-semibold">
            Invite friends
          </Link>
          .
        </p>
      )}
      {state === "taste_off" && (
        <p className="glass text-text-secondary rounded-[var(--radius-card)] border p-4 text-sm">
          Taste Circle is turned off for you right now, so there&apos;s nothing
          to compare yet.
        </p>
      )}
      {state === "needs_ratings" && (
        <div className="space-y-3">
          <p className="text-text text-sm font-semibold">
            Rate {left} more {left === 1 ? "title" : "titles"} to unlock your
            match.
          </p>
          <Button asChild size="lg" className="rounded-full">
            <Link href={features.onboarding ? "/welcome" : "/taste"}>
              <Sparkles aria-hidden="true" className="h-4 w-4" /> Rate a few
              titles
            </Link>
          </Button>
        </div>
      )}
      {state === "ready" && (
        <Button asChild size="lg" className="rounded-full">
          <Link href={`/taste/compare/${target.username}`}>
            <Sparkles aria-hidden="true" className="h-4 w-4" /> See our match
          </Link>
        </Button>
      )}
    </div>
  );
}
