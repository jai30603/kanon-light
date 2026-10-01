import * as React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  getGroupBySlug,
  getGroupFeed,
  getGroupMembers,
  listPendingJoinRequests,
} from "@/features/groups/queries";
import { GroupClient } from "./group-client";

export const dynamic = "force-dynamic";

interface GroupPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: GroupPageProps): Promise<Metadata> {
  const { slug } = await params;
  const group = await getGroupBySlug(slug);

  if (!group) {
    return {
      title: "Group Not Found — Kanon Light",
    };
  }

  return {
    title: `${group.name} — Kanon Light Groups`,
    description:
      group.description ||
      `Join ${group.name} on Kanon Light for discussions, recommendations, and club activities.`,
  };
}

export default async function GroupDetailPage({ params }: GroupPageProps) {
  const { slug } = await params;
  const session = await getCurrentUser();
  const currentUserId = session?.user.id || null;

  const group = await getGroupBySlug(slug, currentUserId);
  if (!group) {
    notFound();
  }

  const isOwner = currentUserId ? group.owner.id === currentUserId : false;

  let initialFeed: import("@/features/groups/queries").PaginatedResult<
    import("@/features/groups/queries").GroupPostItem
  > = { items: [], nextCursor: null, hasMore: false };
  let initialMembers: import("@/features/groups/queries").PaginatedResult<
    import("@/features/groups/queries").GroupMemberItem
  > = { items: [], nextCursor: null, hasMore: false };
  let initialPendingRequests: import("@/features/groups/queries").GroupMemberItem[] =
    [];

  if (!group.isGated) {
    const [feed, members] = await Promise.all([
      getGroupFeed({
        groupId: group.id,
        limit: 20,
        viewerId: currentUserId,
      }),
      getGroupMembers({
        groupId: group.id,
        limit: 20,
        viewerId: currentUserId,
      }),
    ]);

    initialFeed = feed;
    initialMembers = members;

    if (isOwner && !group.isPublic) {
      initialPendingRequests = await listPendingJoinRequests(
        group.id,
        currentUserId!
      );
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <GroupClient
        group={group}
        initialFeed={initialFeed}
        initialMembers={initialMembers}
        initialPendingRequests={initialPendingRequests}
        currentUserId={currentUserId}
      />
    </div>
  );
}
