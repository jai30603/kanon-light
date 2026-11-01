import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { SettingsClient } from "./settings-client";
import { SessionUser } from "@/lib/types";

export const metadata: Metadata = {
  title: "Settings - Kanon Light",
  description:
    "Manage your Kanon Light account, profile, and privacy preferences.",
};

export default async function SettingsPage() {
  const session = await getCurrentUser();

  if (!session) {
    redirect("/login?next=/settings");
  }

  const user: SessionUser = {
    id: session.profile.id,
    username: session.profile.username,
    displayName: session.profile.displayName || session.profile.username,
    initials: (session.profile.displayName || session.profile.username)
      .slice(0, 2)
      .toUpperCase(),
    avatarColor: session.profile.avatarColor,
    isPrivate: session.profile.isPrivate,
    shareLikesWithFollowers: session.profile.shareLikesWithFollowers,
    searchIndexingOptOut: session.profile.searchIndexingOptOut ?? false,
    role: session.profile.role,
  };

  return <SettingsClient user={user} email={session.user.email || ""} />;
}
