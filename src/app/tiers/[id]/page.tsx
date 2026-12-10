import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronLeft, Pencil } from "lucide-react";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getTierList } from "@/features/tiers/queries";
import { FeatureOff } from "@/components/platform/feature-off";
import { TierBoard } from "@/components/tiers/tier-board";
import { TierShareButton } from "@/components/tiers/tier-share-button";
import { TierAdminDelete } from "@/components/tiers/tier-admin-delete";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { formatRelativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id } = await params;
  const features = await getPlatformFeatures();
  const list =
    features.tierLists && z.string().uuid().safeParse(id).success
      ? await getTierList(id, null)
      : null;
  if (!list)
    return { title: "Tier list — Kanon Light", robots: { index: false } };
  return {
    title: `${list.name} — tier list by @${list.owner.username}`,
    description:
      list.description || `A tier list of ${list.items.length} titles.`,
    robots: { index: false, follow: false },
  };
}

export default async function TierListPage({ params }: { params: Params }) {
  const features = await getPlatformFeatures();
  if (!features.tierLists) return <FeatureOff name="Tier lists" />;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const session = await getCurrentUser();
  const viewerId = session?.user.id ?? null;
  const list = await getTierList(id, viewerId);
  if (!list) notFound();
  const isOwner = viewerId === list.owner.id;
  const viewerIsAdmin = session?.profile.role === "admin";

  return (
    <div className="animate-fade-up mx-auto max-w-5xl space-y-6 px-4 pt-4 pb-16 sm:px-6">
      <Link
        href="/tiers"
        className="text-text-secondary hover:text-text inline-flex items-center gap-1 text-sm font-semibold"
      >
        <ChevronLeft aria-hidden="true" className="h-4 w-4" /> Tier lists
      </Link>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <span className="eyebrow">
            {list.isPublic ? "Tier list" : "Private tier list"}
          </span>
          <h1 className="font-heading text-text text-3xl font-black tracking-tight">
            {list.name}
          </h1>
          {list.description && (
            <p className="text-text-secondary mt-1 max-w-2xl text-sm">
              {list.description}
            </p>
          )}
          <p className="text-muted mt-2 flex items-center gap-2 text-xs">
            <UserAvatar
              username={list.owner.username}
              avatarColor={list.owner.avatarColor}
              size="sm"
            />
            <Link
              href={`/u/${list.owner.username}`}
              className="text-text font-semibold hover:underline"
            >
              {list.owner.displayName || `@${list.owner.username}`}
            </Link>
            <span>· updated {formatRelativeTime(list.updatedAt)}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <TierShareButton
            name={list.name}
            username={list.owner.username}
            tiers={list.tiers}
            items={list.items.map((i) => ({
              title: i.title.title,
              tierKey: i.tierKey,
              position: i.position,
            }))}
          />
          {isOwner && (
            <Button asChild className="rounded-full">
              <Link href={`/tiers/${list.id}/edit`}>
                <Pencil aria-hidden="true" className="h-4 w-4" /> Edit
              </Link>
            </Button>
          )}
          {!isOwner && viewerIsAdmin && <TierAdminDelete id={list.id} />}
        </div>
      </header>
      <TierBoard tiers={list.tiers} items={list.items} />
    </div>
  );
}
