import * as React from "react";
import { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getGlobalFeed } from "@/features/feed/queries";
import { FeedClient } from "./feed-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Community Feed — Kanon Light",
  description:
    "Explore community verdicts, reviews, and curated collections across anime, manga, and manhwa.",
};

export default async function FeedPage() {
  const session = await getCurrentUser();
  const feedData = await getGlobalFeed({
    limit: 20,
    viewerId: session?.user.id || null,
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <FeedClient
        initialData={feedData}
        currentUserId={session?.user.id || null}
      />
    </div>
  );
}
