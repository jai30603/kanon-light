import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getCachedTasteCircleConfigSetting } from "@/features/admin/settings-query";
import { SettingsClient } from "./settings-client";
import { getPlatformFeatures } from "@/features/platform/config";
import { getProfileExtras } from "@/features/platform/extras";
import { SpoilerShieldSetting } from "@/components/platform/spoiler-shield-setting";
import { SessionUser } from "@/lib/types";

export const metadata: Metadata = {
  title: "Settings - Kanon Light",
  description:
    "Manage your Kanon Light account, profile, and privacy preferences.",
};

interface SettingsPageProps {
  searchParams?: Promise<{ tab?: string }>;
}

export default async function SettingsPage(props: SettingsPageProps) {
  const [session, resolvedSearchParams, tasteConfigRes, features] =
    await Promise.all([
      getCurrentUser(),
      props.searchParams,
      getCachedTasteCircleConfigSetting().catch(() => null),
      getPlatformFeatures(),
    ]);

  if (!session) {
    redirect("/login?next=/settings");
  }

  const initialTab =
    resolvedSearchParams?.tab === "privacy" ||
    resolvedSearchParams?.tab === "account" ||
    resolvedSearchParams?.tab === "profile" ||
    resolvedSearchParams?.tab === "appearance"
      ? resolvedSearchParams.tab
      : "profile";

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
    tasteCircleOptOut: session.profile.tasteCircleOptOut ?? false,
    tasteMatchNotifications: session.profile.tasteMatchNotifications ?? false,
    role: session.profile.role,
  };

  const extras = features.spoilerShield
    ? await getProfileExtras(session.profile.id)
    : null;

  const notificationsEnabled =
    tasteConfigRes?.value?.notificationsEnabled ?? true;

  return (
    <SettingsClient
      user={user}
      email={session.user.email || ""}
      initialTab={initialTab}
      tasteMatchNotificationsEnabled={notificationsEnabled}
      extraPrivacy={
        extras ? (
          <SpoilerShieldSetting initialEnabled={extras.spoilerShield} />
        ) : null
      }
    />
  );
}
