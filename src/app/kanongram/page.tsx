import * as React from "react";
import { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getGlobalFeed } from "@/features/feed/queries";
import { KanongramClient } from "./kanongram-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kanongram — Kanon Light",
  description:
    "Social hub for anime, manga, and manhwa fans: community updates, reviews, timeline verdicts, collections, and member discovery.",
};

export default async function KanongramPage() {
  const session = await getCurrentUser();
  const feedData = await getGlobalFeed({
    limit: 20,
    viewerId: session?.user.id || null,
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <KanongramClient
        initialData={feedData}
        currentUserId={session?.user.id || null}
      />
    </div>
  );
}
