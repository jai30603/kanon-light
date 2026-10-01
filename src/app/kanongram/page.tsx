import * as React from "react";
import { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getGlobalFeed } from "@/features/feed/queries";
import { browsePublicGroups, getMyGroups } from "@/features/groups/queries";
import { KanongramClient } from "./kanongram-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kanongram — Kanon Light",
  description:
    "Social hub for anime, manga, and manhwa fans: community reviews, timeline verdicts, collections, member discovery, and community groups.",
};

export default async function KanongramPage() {
  const session = await getCurrentUser();
  const [feedData, myGroups, initialGroups] = await Promise.all([
    getGlobalFeed({
      limit: 20,
      viewerId: session?.user.id || null,
    }),
    session ? getMyGroups(session.user.id) : Promise.resolve([]),
    browsePublicGroups({
      limit: 12,
      viewerId: session?.user.id || null,
    }),
  ]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <KanongramClient
        initialData={feedData}
        initialMyGroups={myGroups}
        initialPublicGroups={initialGroups}
        currentUserId={session?.user.id || null}
      />
    </div>
  );
}
