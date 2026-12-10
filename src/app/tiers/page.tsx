import Link from "next/link";
import type { Metadata } from "next";
import { LayoutList, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getTierLists, type TierListSummary } from "@/features/tiers/queries";
import { PageHeader } from "@/components/platform/page-header";
import { CollectionsHubNav } from "@/components/collections/collections-hub-nav";
import { FeatureOff } from "@/components/platform/feature-off";
import { SectionHeading } from "@/components/platform/section-heading";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { GeneratedCover } from "@/components/ui/generated-cover";
import { formatRelativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tier lists — Kanon Light",
  description: "Rank your favourite anime, manga and manhwa into tiers.",
};

function TierListCard({ list }: { list: TierListSummary }) {
  return (
    <Link
      href={`/tiers/${list.id}`}
      className="glass group focus-visible:ring-ring block space-y-3 rounded-[var(--radius-card)] border p-4 transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="grid grid-cols-4 gap-1.5">
        {Array.from({ length: 4 }).map((_, i) => {
          const t = list.preview[i];
          return t ? (
            <GeneratedCover
              key={t.id}
              id={t.id}
              title={t.title}
              type={t.type}
              coverUrl={t.coverUrl}
              size="responsive"
            />
          ) : (
            <div
              key={i}
              className="bg-surface-2 aspect-[2/3] rounded-[var(--radius-poster)]"
            />
          );
        })}
      </div>
      <div>
        <h3 className="font-heading text-text group-hover:text-accent-fg line-clamp-1 font-bold">
          {list.name}
        </h3>
        <p className="text-muted mt-1 flex items-center gap-2 text-xs">
          <UserAvatar
            username={list.owner.username}
            avatarColor={list.owner.avatarColor}
            size="sm"
          />
          <span className="truncate">@{list.owner.username}</span>
          <span>·</span>
          <span className="tabular-nums">{list.itemCount} titles</span>
          <span>·</span>
          <span>{formatRelativeTime(list.updatedAt)}</span>
          {!list.isPublic && <span className="text-accent-fg">Private</span>}
        </p>
      </div>
    </Link>
  );
}

export default async function TiersPage() {
  const features = await getPlatformFeatures();
  if (!features.tierLists) return <FeatureOff name="Tier lists" />;

  const session = await getCurrentUser();
  const viewerId = session?.user.id ?? null;
  const [mine, recent] = await Promise.all([
    viewerId
      ? getTierLists(viewerId, { ownerId: viewerId, limit: 12 })
      : Promise.resolve([]),
    getTierLists(viewerId, { limit: 36 }),
  ]);
  const community = recent.filter((l) => l.owner.id !== viewerId);

  return (
    <div className="animate-fade-up mx-auto max-w-[1240px] space-y-8 px-4 pt-4 pb-16 sm:px-6 lg:px-8">
      <CollectionsHubNav username={session?.profile?.username ?? null} />
      <PageHeader
        icon={LayoutList}
        eyebrow="Create and share"
        title="Tier lists"
        description="Rank anything from S to D. Share the board, download an image, and argue about it in the comments of your life."
        actions={
          <Button asChild className="rounded-full">
            <Link href="/tiers/new">
              <Plus aria-hidden="true" className="h-4 w-4" /> New tier list
            </Link>
          </Button>
        }
      />

      {mine.length > 0 && (
        <section aria-labelledby="tiers-mine" className="space-y-3">
          <SectionHeading id="tiers-mine" title="Your tier lists" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {mine.map((l) => (
              <TierListCard key={l.id} list={l} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="tiers-recent" className="space-y-3">
        <SectionHeading
          id="tiers-recent"
          eyebrow="Community"
          title="Fresh tier lists"
        />
        {community.length === 0 ? (
          <EmptyState
            icon={LayoutList}
            title="No tier lists yet"
            description="Make the first one and set the standard."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {community.map((l) => (
              <TierListCard key={l.id} list={l} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
