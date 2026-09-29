import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getUserLibrary } from "@/features/library/queries";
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

  const { entries } = await getUserLibrary(
    session.profile?.username || "",
    session.user.id
  );

  return (
    <LibraryClient
      initialEntries={entries}
      username={session.profile?.username || ""}
    />
  );
}
