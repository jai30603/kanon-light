"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SessionUser } from "@/lib/types";
import { AVATAR_COLOR_TOKENS } from "@/lib/validation/auth";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { AppearanceSettings } from "@/components/theme/palette-picker";
import {
  updateProfileAction,
  updatePrivacyAction,
  changeEmailAction,
  changePasswordAction,
  logoutAllDevicesAction,
  deleteAccountAction,
} from "@/features/profile/actions";
import {
  updateTasteOptOutAction,
  updateTasteMatchNotificationsAction,
} from "@/features/taste/actions";
import {
  User,
  Shield,
  KeyRound,
  LogOut,
  AlertTriangle,
  Loader2,
  Palette,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Spoken names for the avatar colour tokens. */
const AVATAR_COLOR_NAMES: Record<string, string> = {
  "text-primary": "Mint",
  "text-cyan": "Cyan",
  "text-amber": "Amber",
  "text-rose": "Rose",
  "text-emerald": "Emerald",
  "text-blue": "Blue",
  "text-indigo": "Indigo",
  "text-fuchsia": "Fuchsia",
};

export interface SettingsClientProps {
  user: SessionUser;
  email: string;
  initialTab?: string;
  tasteMatchNotificationsEnabled?: boolean;
  /** Extra privacy-tab sections from platform features (spoiler shield). */
  extraPrivacy?: React.ReactNode;
}

export function SettingsClient({
  user,
  email,
  initialTab = "profile",
  tasteMatchNotificationsEnabled = true,
  extraPrivacy,
}: SettingsClientProps) {
  const { toast } = useToast();
  const router = useRouter();

  // Profile tab state
  const [displayName, setDisplayName] = React.useState(user.displayName);
  const [bio, setBio] = React.useState("");
  const [avatarColor, setAvatarColor] = React.useState(
    user.avatarColor || "text-primary"
  );
  const [profilePending, setProfilePending] = React.useState(false);

  // Privacy tab state
  const [isPrivate, setIsPrivate] = React.useState(user.isPrivate ?? false);
  const [shareLikesWithFollowers, setShareLikesWithFollowers] = React.useState(
    user.shareLikesWithFollowers ?? true
  );
  const [searchIndexingOptOut, setSearchIndexingOptOut] = React.useState(
    user.searchIndexingOptOut ?? false
  );
  const [tasteCircleOptOut, setTasteCircleOptOut] = React.useState(
    user.tasteCircleOptOut ?? false
  );
  const [tasteMatchNotifications, setTasteMatchNotifications] = React.useState(
    user.tasteMatchNotifications ?? false
  );
  const [privacyPending, setPrivacyPending] = React.useState(false);

  // Email change state
  const [newEmail, setNewEmail] = React.useState("");
  const [emailPending, setEmailPending] = React.useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmNewPassword, setConfirmNewPassword] = React.useState("");
  const [passwordPending, setPasswordPending] = React.useState(false);

  // Danger zone state
  const [deleteConfirmUsername, setDeleteConfirmUsername] = React.useState("");
  const [deletePassword, setDeletePassword] = React.useState("");
  const [deletePending, setDeletePending] = React.useState(false);

  // Handle Profile Update
  async function handleUpdateProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfilePending(true);

    const formData = new FormData();
    formData.set("displayName", displayName);
    formData.set("bio", bio);
    formData.set("avatarColor", avatarColor);

    try {
      const res = await updateProfileAction(null, formData);
      if (res.success) {
        toast({
          title: "Profile Updated",
          description: res.message || "Your profile changes have been saved.",
          type: "success",
        });
      } else {
        toast({
          title: "Update Failed",
          description: res.error || "Could not update profile.",
          type: "danger",
        });
      }
    } catch {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        type: "danger",
      });
    } finally {
      setProfilePending(false);
    }
  }

  // Handle Privacy Toggle
  async function handleUpdatePrivacy(newPrivacyState: boolean) {
    setIsPrivate(newPrivacyState);
    setPrivacyPending(true);

    const formData = new FormData();
    formData.set("isPrivate", String(newPrivacyState));

    try {
      const res = await updatePrivacyAction(null, formData);
      if (res.success) {
        toast({
          title: "Privacy Updated",
          description: res.message,
          type: "success",
        });
      } else {
        setIsPrivate(!newPrivacyState);
        toast({
          title: "Error",
          description: res.error || "Failed to update privacy settings.",
          type: "danger",
        });
      }
    } catch {
      setIsPrivate(!newPrivacyState);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        type: "danger",
      });
    } finally {
      setPrivacyPending(false);
    }
  }

  // Handle Share Likes Toggle
  async function handleUpdateShareLikes(newState: boolean) {
    setShareLikesWithFollowers(newState);
    setPrivacyPending(true);

    const formData = new FormData();
    formData.set("shareLikesWithFollowers", String(newState));

    try {
      const res = await updatePrivacyAction(null, formData);
      if (res.success) {
        toast({
          title: "Privacy Updated",
          description: "Your like sharing preference has been saved.",
          type: "success",
        });
        router.refresh();
      } else {
        setShareLikesWithFollowers(!newState);
        toast({
          title: "Update Failed",
          description: res.error || "Failed to update preference.",
          type: "danger",
        });
      }
    } catch {
      setShareLikesWithFollowers(!newState);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        type: "danger",
      });
    } finally {
      setPrivacyPending(false);
    }
  }

  // Handle Search Engine Indexing Opt-Out Toggle
  async function handleToggleSearchIndexing(allowIndexing: boolean) {
    const optOut = !allowIndexing;
    setSearchIndexingOptOut(optOut);
    setPrivacyPending(true);

    const formData = new FormData();
    formData.set("searchIndexingOptOut", String(optOut));

    try {
      const res = await updatePrivacyAction(null, formData);
      if (res.success) {
        toast({
          title: "Privacy Updated",
          description: allowIndexing
            ? "Your public profile and collections can now be indexed by search engines."
            : "Search engines are now requested not to index your profile or collections.",
          type: "success",
        });
        router.refresh();
      } else {
        setSearchIndexingOptOut(!optOut);
        toast({
          title: "Update Failed",
          description:
            res.error || "Failed to update search indexing preference.",
          type: "danger",
        });
      }
    } catch {
      setSearchIndexingOptOut(!optOut);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        type: "danger",
      });
    } finally {
      setPrivacyPending(false);
    }
  }

  // Handle Taste Circle Opt-Out Toggle
  async function handleToggleTasteCircle(appearInMatches: boolean) {
    const optOut = !appearInMatches;
    setTasteCircleOptOut(optOut);
    setPrivacyPending(true);

    try {
      const res = await updateTasteOptOutAction({ optOut });
      if (res.success) {
        toast({
          title: "Privacy Updated",
          description: optOut
            ? "You have opted out of Taste Circle matching."
            : "You now appear in Taste Circle matches.",
          type: "success",
        });
        router.refresh();
      } else {
        setTasteCircleOptOut(!optOut);
        toast({
          title: "Update Failed",
          description: res.error || "Failed to update Taste Circle preference.",
          type: "danger",
        });
      }
    } catch {
      setTasteCircleOptOut(!optOut);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        type: "danger",
      });
    } finally {
      setPrivacyPending(false);
    }
  }

  // Handle Taste Match Notifications Toggle
  async function handleToggleTasteMatchNotifications(enabled: boolean) {
    setTasteMatchNotifications(enabled);
    setPrivacyPending(true);

    try {
      const res = await updateTasteMatchNotificationsAction({ enabled });
      if (res.success) {
        toast({
          title: "Preferences Updated",
          description: enabled
            ? "You will be notified about new Taste Circle matches."
            : "Taste Circle match notifications turned off.",
          type: "success",
        });
        router.refresh();
      } else {
        setTasteMatchNotifications(!enabled);
        toast({
          title: "Update Failed",
          description:
            res.error || "Failed to update match notification preference.",
          type: "danger",
        });
      }
    } catch {
      setTasteMatchNotifications(!enabled);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        type: "danger",
      });
    } finally {
      setPrivacyPending(false);
    }
  }

  // Handle Email Change
  async function handleChangeEmail(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEmailPending(true);

    const formData = new FormData();
    formData.set("newEmail", newEmail);

    try {
      const res = await changeEmailAction(null, formData);
      if (res.success) {
        toast({
          title: "Confirmation Sent",
          description: res.message,
          type: "success",
        });
        setNewEmail("");
      } else {
        toast({
          title: "Failed to Update Email",
          description: res.error,
          type: "danger",
        });
      }
    } catch {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        type: "danger",
      });
    } finally {
      setEmailPending(false);
    }
  }

  // Handle Password Change
  async function handleChangePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      toast({
        title: "Password Mismatch",
        description: "New passwords do not match.",
        type: "danger",
      });
      return;
    }

    setPasswordPending(true);
    const formData = new FormData();
    formData.set("currentPassword", currentPassword);
    formData.set("newPassword", newPassword);
    formData.set("confirmNewPassword", confirmNewPassword);

    try {
      const res = await changePasswordAction(null, formData);
      if (res.success) {
        toast({
          title: "Password Updated",
          description: res.message,
          type: "success",
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
      } else {
        toast({
          title: "Failed",
          description: res.error,
          type: "danger",
        });
      }
    } catch {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        type: "danger",
      });
    } finally {
      setPasswordPending(false);
    }
  }

  // Handle Global Logout
  async function handleLogoutAllDevices() {
    try {
      await logoutAllDevicesAction();
    } catch {
      router.push("/login");
    }
  }

  // Handle Delete Account
  async function handleDeleteAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (deleteConfirmUsername.toLowerCase() !== user.username.toLowerCase()) {
      toast({
        title: "Username Mismatch",
        description: "The confirmation username does not match your username.",
        type: "danger",
      });
      return;
    }

    setDeletePending(true);
    const formData = new FormData();
    formData.set("usernameConfirmation", deleteConfirmUsername);
    formData.set("password", deletePassword);

    try {
      const res = await deleteAccountAction(null, formData);
      if (res && !res.success) {
        toast({
          title: "Deletion Failed",
          description: res.error || "Could not delete account.",
          type: "danger",
        });
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes("NEXT_REDIRECT")) {
        throw err;
      }
      toast({
        title: "Error",
        description: "Failed to delete account.",
        type: "danger",
      });
    } finally {
      setDeletePending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 space-y-1">
        <h1 className="font-heading text-text text-2xl font-bold tracking-tight">
          Settings
        </h1>
        <p className="text-text-secondary text-xs">
          Manage your account credentials, profile customization, and privacy
          preferences
        </p>
      </div>

      <Tabs defaultValue={initialTab} className="space-y-6">
        <TabsList className="h-10">
          <TabsTrigger value="profile" className="gap-2 px-4">
            <User className="h-3.5 w-3.5" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="account" className="gap-2 px-4">
            <KeyRound className="h-3.5 w-3.5" />
            Account
          </TabsTrigger>
          <TabsTrigger value="privacy" className="gap-2 px-4">
            <Shield className="h-3.5 w-3.5" />
            Privacy
          </TabsTrigger>
          <TabsTrigger value="appearance" className="gap-2 px-4">
            <Palette className="h-3.5 w-3.5" />
            Appearance
          </TabsTrigger>
        </TabsList>

        {/* APPEARANCE TAB */}
        <TabsContent value="appearance">
          <div className="glass rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <AppearanceSettings />
          </div>
        </TabsContent>

        {/* PROFILE TAB */}
        <TabsContent value="profile">
          <div className="glass space-y-6 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <div className="flex items-start gap-4">
              <UserAvatar
                name={displayName || user.username}
                initials={user.initials}
                size="lg"
                className={avatarColor}
              />
              <div className="space-y-1">
                <h2 className="text-text text-sm font-semibold">
                  Avatar Preview
                </h2>
                <p className="text-text-secondary text-xs">
                  Pick the colour your avatar uses everywhere on Kanon Light.
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              {/* Avatar Color Picker */}
              <div className="space-y-2">
                <label className="text-text block text-xs font-medium">
                  Avatar Accent Color
                </label>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_COLOR_TOKENS.map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => setAvatarColor(token)}
                      aria-label={`${AVATAR_COLOR_NAMES[token] ?? "Colour"} avatar colour`}
                      aria-pressed={avatarColor === token}
                      className={cn(
                        "border-border flex h-8 w-8 items-center justify-center rounded-full border transition-transform",
                        avatarColor === token
                          ? "ring-ring ring-offset-background scale-110 ring-2 ring-offset-2"
                          : "hover:scale-105",
                        "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none"
                      )}
                    >
                      <span
                        className={cn("h-4 w-4 rounded-full font-bold", token)}
                      >
                        ●
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Username (Read-Only) */}
              <div className="space-y-1">
                <label className="text-text block text-xs font-medium">
                  Username
                </label>
                <Input
                  disabled
                  value={user.username}
                  className="w-full font-mono text-xs opacity-70"
                />
                <p className="text-muted text-[11px]">
                  Usernames cannot be changed after registration.
                </p>
              </div>

              {/* Display Name */}
              <div className="space-y-1">
                <label
                  htmlFor="displayName"
                  className="text-text block text-xs font-medium"
                >
                  Display Name
                </label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={40}
                  placeholder="Your display name"
                  className="w-full"
                />
              </div>

              {/* Bio */}
              <div className="space-y-1">
                <label
                  htmlFor="bio"
                  className="text-text block text-xs font-medium"
                >
                  Bio (Max 200 characters)
                </label>
                <Textarea
                  id="bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={200}
                  rows={3}
                  placeholder="Tell other fans about your favorite genres or top recommendations..."
                  className="w-full"
                />
                <div className="text-muted text-right text-[11px]">
                  {bio.length} / 200
                </div>
              </div>

              <div className="pt-2">
                <Button type="submit" disabled={profilePending} size="sm">
                  {profilePending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" />
                      Saving changes...
                    </>
                  ) : (
                    "Save profile changes"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </TabsContent>

        {/* ACCOUNT TAB */}
        <TabsContent value="account" className="space-y-6">
          {/* Email Change */}
          <div className="glass space-y-4 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <h2 className="text-text text-sm font-semibold">Email Address</h2>
            <p className="text-text-secondary text-xs">
              Current email:{" "}
              <strong className="text-text font-mono">{email}</strong>
            </p>
            <form onSubmit={handleChangeEmail} className="space-y-3">
              <div className="max-w-md space-y-1">
                <label
                  htmlFor="newEmail"
                  className="text-text block text-xs font-medium"
                >
                  New Email Address
                </label>
                <Input
                  id="newEmail"
                  type="email"
                  autoComplete="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="new-email@example.com"
                />
              </div>
              <Button
                type="submit"
                disabled={emailPending || !newEmail}
                size="sm"
              >
                {emailPending ? "Sending confirmation..." : "Change email"}
              </Button>
            </form>
          </div>

          {/* Password Change */}
          <div className="glass space-y-4 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <h2 className="text-text text-sm font-semibold">Change Password</h2>
            <form
              onSubmit={handleChangePassword}
              className="max-w-md space-y-3"
            >
              <div className="space-y-1">
                <label
                  htmlFor="currentPassword"
                  className="text-text block text-xs font-medium"
                >
                  Current Password
                </label>
                <Input
                  id="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="newPassword"
                  className="text-text block text-xs font-medium"
                >
                  New Password (min 8 characters)
                </label>
                <Input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="confirmNewPassword"
                  className="text-text block text-xs font-medium"
                >
                  Confirm New Password
                </label>
                <Input
                  id="confirmNewPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                disabled={passwordPending || !currentPassword || !newPassword}
                size="sm"
              >
                {passwordPending ? "Updating password..." : "Update password"}
              </Button>
            </form>
          </div>

          {/* Global Logout */}
          <div className="glass flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] sm:flex-row sm:items-center">
            <div>
              <h2 className="text-text text-sm font-semibold">
                Active Sessions
              </h2>
              <p className="text-text-secondary text-xs">
                Log out of all active browsers and mobile sessions across all
                devices
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLogoutAllDevices}
              className="shrink-0 gap-2"
            >
              <LogOut className="h-4 w-4" />
              Log out all devices
            </Button>
          </div>

          {/* Danger Zone: Account Deletion */}
          <div className="border-danger/40 bg-danger/5 space-y-4 rounded-[var(--radius-card)] border p-6">
            <div className="text-danger flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-sm font-bold">Danger Zone: Delete Account</h2>
            </div>
            <p className="text-text-secondary text-xs leading-relaxed">
              Permanently delete your Kanon Light user account, profile
              metadata, and all associated library tracking. This action cannot
              be undone.
            </p>
            <form onSubmit={handleDeleteAccount} className="max-w-md space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="confirmUsername"
                  className="text-text block text-xs font-medium"
                >
                  Type your username (
                  <strong className="font-mono">{user.username}</strong>) to
                  confirm:
                </label>
                <Input
                  id="confirmUsername"
                  value={deleteConfirmUsername}
                  onChange={(e) => setDeleteConfirmUsername(e.target.value)}
                  placeholder={user.username}
                  className="font-mono text-base md:text-xs"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="deletePassword"
                  className="text-text block text-xs font-medium"
                >
                  Enter your password:
                </label>
                <Input
                  id="deletePassword"
                  type="password"
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={
                  deletePending ||
                  deleteConfirmUsername.toLowerCase() !==
                    user.username.toLowerCase() ||
                  !deletePassword
                }
              >
                {deletePending
                  ? "Deleting account..."
                  : "Permanently delete account"}
              </Button>
            </form>
          </div>
        </TabsContent>

        {/* PRIVACY TAB */}
        <TabsContent value="privacy">
          <div className="glass space-y-6 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-text text-sm font-semibold">
                  Private Profile
                </h2>
                <p className="text-text-secondary max-w-md text-xs">
                  When on, only you and followers you approve can see your
                  library, stats and verdicts. New followers must send a
                  request, and everyone else sees a private profile notice.
                </p>
              </div>
              <label className="relative inline-flex cursor-pointer items-center select-none">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  disabled={privacyPending}
                  onChange={(e) => handleUpdatePrivacy(e.target.checked)}
                  className="peer sr-only"
                />
                <div className="bg-surface-2 after:bg-text after:border-border peer-checked:bg-primary peer border-border peer-checked:after:border-primary-foreground peer-checked:after:bg-primary-foreground peer-focus-visible:ring-ring h-6 w-11 rounded-full border peer-focus-visible:ring-2 after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:border after:transition-all after:content-[''] peer-checked:after:translate-x-full"></div>
              </label>
            </div>

            <div className="border-border border-t pt-6">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-text text-sm font-semibold">
                    Share Likes & Favorites with Followers
                  </h2>
                  <p className="text-text-secondary max-w-md text-xs">
                    Allow people you follow to see when you&apos;ve liked or
                    favorited titles, reviews, collections, and Kanongram posts.
                    If turned off, your likes will never appear in their
                    &ldquo;Liked by people you follow&rdquo; recommendations.
                  </p>
                </div>
                <label className="relative inline-flex cursor-pointer items-center select-none">
                  <input
                    type="checkbox"
                    checked={shareLikesWithFollowers}
                    disabled={privacyPending}
                    onChange={(e) => handleUpdateShareLikes(e.target.checked)}
                    className="peer sr-only"
                  />
                  <div className="bg-surface-2 after:bg-text after:border-border peer-checked:bg-primary peer border-border peer-checked:after:border-primary-foreground peer-checked:after:bg-primary-foreground peer-focus-visible:ring-ring h-6 w-11 rounded-full border peer-focus-visible:ring-2 after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:border after:transition-all after:content-[''] peer-checked:after:translate-x-full"></div>
                </label>
              </div>
            </div>

            <div className="border-border border-t pt-6">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-text text-sm font-semibold">
                    Search Engine Visibility
                  </h2>
                  <p className="text-text-secondary max-w-md text-xs">
                    Let search engines show my public profile and content. When
                    turned off, your profile and collections emit a noindex tag
                    and are excluded from sitemaps. Private accounts are never
                    indexable regardless of this setting.
                  </p>
                </div>
                <label className="relative inline-flex cursor-pointer items-center select-none">
                  <input
                    type="checkbox"
                    checked={!searchIndexingOptOut}
                    disabled={privacyPending}
                    onChange={(e) =>
                      handleToggleSearchIndexing(e.target.checked)
                    }
                    className="peer sr-only"
                  />
                  <div className="bg-surface-2 after:bg-text after:border-border peer-checked:bg-primary peer border-border peer-checked:after:border-primary-foreground peer-checked:after:bg-primary-foreground peer-focus-visible:ring-ring h-6 w-11 rounded-full border peer-focus-visible:ring-2 after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:border after:transition-all after:content-[''] peer-checked:after:translate-x-full"></div>
                </label>
              </div>
            </div>

            <div
              id="taste-circle"
              className="border-border scroll-mt-6 border-t pt-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-text text-sm font-semibold">
                    Taste Circle
                  </h2>
                  <p className="text-text text-xs font-medium">
                    Appear in other people&apos;s Taste Circle
                  </p>
                  <p className="text-text-secondary max-w-md text-xs">
                    Turning this off hides you from other people&apos;s matches
                    and from your own Taste Circle. Your ratings and reviews are
                    not changed.
                  </p>
                  {isPrivate && (
                    <p className="text-muted text-xs italic">
                      Your profile is currently private. Private accounts are
                      already excluded from Taste Circle discovery regardless of
                      this setting.
                    </p>
                  )}
                </div>
                <label className="relative inline-flex shrink-0 cursor-pointer items-center select-none">
                  <input
                    type="checkbox"
                    aria-label="Appear in other people's Taste Circle"
                    checked={!tasteCircleOptOut}
                    disabled={privacyPending}
                    onChange={(e) => handleToggleTasteCircle(e.target.checked)}
                    className="peer sr-only"
                  />
                  <div className="bg-surface-2 after:bg-text after:border-border peer-checked:bg-primary peer border-border peer-checked:after:border-primary-foreground peer-checked:after:bg-primary-foreground peer-focus-visible:ring-ring h-6 w-11 rounded-full border peer-focus-visible:ring-2 after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:border after:transition-all after:content-[''] peer-checked:after:translate-x-full"></div>
                </label>
              </div>

              {/* Taste Circle Match Notifications Toggle */}
              {tasteMatchNotificationsEnabled && (
                <div className="border-border/60 flex items-start justify-between gap-4 border-t pt-4">
                  <div className="space-y-1">
                    <p className="text-text text-xs font-medium">
                      Notify me about new Taste Circle matches
                    </p>
                    <p className="text-text-secondary max-w-md text-xs">
                      You will get at most one notification a week. It never
                      shows names or percentages.
                    </p>
                  </div>
                  <label className="relative inline-flex shrink-0 cursor-pointer items-center select-none">
                    <input
                      type="checkbox"
                      aria-label="Notify me about new Taste Circle matches"
                      checked={tasteMatchNotifications}
                      disabled={privacyPending}
                      onChange={(e) =>
                        handleToggleTasteMatchNotifications(e.target.checked)
                      }
                      className="peer sr-only"
                    />
                    <div className="bg-surface-2 after:bg-text after:border-border peer-checked:bg-primary peer border-border peer-checked:after:border-primary-foreground peer-checked:after:bg-primary-foreground peer-focus-visible:ring-ring h-6 w-11 rounded-full border peer-focus-visible:ring-2 after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:border after:transition-all after:content-[''] peer-checked:after:translate-x-full"></div>
                  </label>
                </div>
              )}
            </div>
          </div>
          {extraPrivacy}
        </TabsContent>
      </Tabs>
    </div>
  );
}
