import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { LayoutList } from "lucide-react";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getTierList } from "@/features/tiers/queries";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { TierBuilder } from "@/components/tiers/tier-builder";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit tier list — Kanon Light",
  robots: { index: false, follow: false },
};

export default async function EditTierListPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const features = await getPlatformFeatures();
  if (!features.tierLists) return <FeatureOff name="Tier lists" />;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const session = await getCurrentUser();
  if (!session) redirect(`/login?next=/tiers/${id}/edit`);

  const list = await getTierList(id, session.user.id);
  if (!list || list.owner.id !== session.user.id) notFound();

  return (
    <div className="animate-fade-up mx-auto max-w-5xl space-y-6 px-4 pt-4 pb-16 sm:px-6">
      <PageHeader
        icon={LayoutList}
        eyebrow="Tier lists"
        title="Edit tier list"
      />
      <TierBuilder
        initial={{
          id: list.id,
          name: list.name,
          description: list.description,
          isPublic: list.isPublic,
          tiers: list.tiers,
          items: list.items
            .sort((a, b) => a.position - b.position)
            .map((i) => ({
              tierKey: i.tierKey,
              title: {
                id: i.title.id,
                slug: i.title.slug,
                title: i.title.title,
                type: i.title.type,
                year: i.title.year,
                coverImageUrl: i.title.coverUrl,
              },
            })),
        }}
      />
    </div>
  );
}
