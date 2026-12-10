import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { UserPlus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getSiteUrl } from "@/features/seo/rules";
import { invitePath } from "@/features/invites/rules";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { InviteLinkCard } from "@/components/invites/invite-link-card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Invite friends — Kanon Light",
  robots: { index: false, follow: false },
};

const STEPS = [
  "Send your link to a friend.",
  "They sign up and rate a few titles they know.",
  "You both see how close your taste is, title by title.",
];

export default async function InvitePage() {
  const features = await getPlatformFeatures();
  if (!features.invites) return <FeatureOff name="Invites" />;
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/invite");
  const username = session.profile.username;

  return (
    <div className="animate-fade-up mx-auto max-w-3xl space-y-6 px-4 pt-4 pb-16 sm:px-6">
      <PageHeader
        icon={UserPlus}
        eyebrow="Invite friends"
        title="Compare your taste with me"
        description="Share one link. Friends who join can see how well your taste matches."
      />
      <InviteLinkCard path={invitePath(username)} siteUrl={getSiteUrl()} />
      <ol className="glass text-text-secondary list-decimal space-y-2 rounded-[var(--radius-card)] border p-5 pl-10 text-sm">
        {STEPS.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className="text-muted text-xs">
        Your link only works while your profile is public and you&apos;re in
        Taste Circle. We don&apos;t track who opens it.
      </p>
    </div>
  );
}
