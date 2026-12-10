import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { LayoutList } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { TierBuilder } from "@/components/tiers/tier-builder";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New tier list — Kanon Light",
  robots: { index: false, follow: false },
};

export default async function NewTierListPage() {
  const features = await getPlatformFeatures();
  if (!features.tierLists) return <FeatureOff name="Tier lists" />;
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/tiers/new");

  return (
    <div className="animate-fade-up mx-auto max-w-5xl space-y-6 px-4 pt-4 pb-16 sm:px-6">
      <PageHeader
        icon={LayoutList}
        eyebrow="Tier lists"
        title="New tier list"
        description="Add titles, then pick a tier for each. Use the arrows to reorder within a tier."
      />
      <TierBuilder />
    </div>
  );
}
