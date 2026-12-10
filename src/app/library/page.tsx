import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  getReviewedTitleIds,
  getUserLibrary,
} from "@/features/library/queries";
import { getPlatformFeatures } from "@/features/platform/config";
import { LibraryClient } from "./library-client";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Library — Kanon Light",
  description:
    "Track anime, manga, and manhwa progress, statuses, and ratings.",
};

export default async function LibraryPage() {
  const session = await getCurrentUser();

  if (!session?.user) {
    redirect("/login?next=/library");
  }

  const [{ entries }, features] = await Promise.all([
    getUserLibrary(session.profile?.username || "", session.user.id),
    getPlatformFeatures(),
  ]);
  // Only the diary needs reviewed titles; skip the query when it is off.
  const reviewedTitleIds = features.diary
    ? await getReviewedTitleIds(session.user.id)
    : [];

  return (
    <LibraryClient
      initialEntries={entries}
      username={session.profile?.username || ""}
      reviewedTitleIds={reviewedTitleIds}
    />
  );
}
