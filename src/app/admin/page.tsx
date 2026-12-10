import Link from "next/link";
import { requireAdminPage } from "@/features/admin/require-admin-page";
import { getAdminStatsAction } from "@/features/admin/stats";
import { getAppSetting } from "@/features/admin/settings-query";
import { CommentsFeatureSwitch } from "./comments-feature-switch";
import { CollectionsDirectoryFeatureSwitch } from "./collections-directory-feature-switch";
import { SocialProofFeatureSwitch } from "./social-proof-feature-switch";
import { SeoIndexingSetting } from "./seo-indexing-setting";
import { PermalinkPagesSetting } from "./permalink-pages-setting";
import { TasteCircleSetting } from "./taste-circle-setting";
import { TasteCardSetting } from "./taste-card-setting";
import { BadgesSetting } from "./badges-setting";
import { AcademySetting } from "./academy-setting";
import { PlatformFeaturesSetting } from "./platform-features-setting";
import { getPlatformFeatures } from "@/features/platform/config";
import { GuestFeedPreviewSetting } from "./guest-feed-preview-setting";
import { FeedOrderingSettings } from "./feed-ordering-settings";
import {
  parseGuestFeedPreviewCount,
  DEFAULT_GUEST_FEED_PREVIEW_COUNT,
} from "@/features/feed/rules";
import {
  DEFAULT_TASTE_CIRCLE_CONFIG,
  type TasteCircleConfig,
  DEFAULT_TASTE_CARD_CONFIG,
  type TasteCardConfig,
  DEFAULT_BADGES_CONFIG,
  type BadgesConfig,
  DEFAULT_ACADEMY_CONFIG,
  type AcademyConfig,
} from "@/lib/validation/settings";
import { getTasteDiagnostics } from "@/features/taste/diagnostics";
import { Card } from "@/components/ui/card";
import {
  Users,
  Film,
  AlertTriangle,
  Newspaper,
  ArrowRight,
  ShieldAlert,
  Lock,
  CheckCircle,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireAdminPage();

  const [
    statsRes,
    commentsSettingRes,
    collectionsDirRes,
    socialProofRes,
    seoIndexingRes,
    permalinkPagesRes,
    tasteCircleConfigRes,
    tasteCardConfigRes,
    badgesConfigRes,
    academyConfigRes,
    guestFeedRes,
    prioritizeFollowingRes,
    unseenWindowDaysRes,
    tasteDiagnosticsRes,
    platformFeatures,
  ] = await Promise.all([
    getAdminStatsAction(),
    getAppSetting<{ enabled: boolean }>("comments_enabled", {
      enabled: true,
    }),
    getAppSetting<{ enabled: boolean }>("collections_directory_enabled", {
      enabled: true,
    }),
    getAppSetting<{ enabled: boolean }>("social_proof_enabled", {
      enabled: true,
    }),
    getAppSetting<{ enabled: boolean }>("seo_indexing_enabled", {
      enabled: false,
    }),
    getAppSetting<{ enabled: boolean }>("permalink_pages_enabled", {
      enabled: true,
    }),
    getAppSetting<TasteCircleConfig>(
      "taste_circle_config",
      DEFAULT_TASTE_CIRCLE_CONFIG
    ),
    getAppSetting<TasteCardConfig>(
      "taste_card_config",
      DEFAULT_TASTE_CARD_CONFIG
    ),
    getAppSetting<BadgesConfig>("badges_config", DEFAULT_BADGES_CONFIG),
    getAppSetting<AcademyConfig>("academy_config", DEFAULT_ACADEMY_CONFIG),
    getAppSetting<number | { count: number }>(
      "guest_feed_preview_count",
      DEFAULT_GUEST_FEED_PREVIEW_COUNT
    ),
    getAppSetting<{ enabled: boolean }>("feed_prioritize_following", {
      enabled: true,
    }),
    getAppSetting<number | { days: number }>("feed_unseen_window_days", 3),
    getTasteDiagnostics(),
    getPlatformFeatures(),
  ]);

  const stats = statsRes.data || {
    totalUsers: 0,
    suspendedUsers: 0,
    totalTitles: 0,
    publishableTitles: 0,
    adminLockedTitles: 0,
    pendingReports: 0,
    pendingNews: 0,
  };

  const commentsEnabled = commentsSettingRes.value.enabled;
  const collectionsDirEnabled = collectionsDirRes.value.enabled;
  const socialProofEnabled = socialProofRes.value.enabled;
  const seoIndexingEnabled = seoIndexingRes.value.enabled;
  const permalinkPagesEnabled = permalinkPagesRes.value.enabled;
  const guestFeedPreviewCount = parseGuestFeedPreviewCount(guestFeedRes.value);
  const prioritizeFollowing = prioritizeFollowingRes.value.enabled;
  const rawWindowDays = unseenWindowDaysRes.value;
  const unseenWindowDays =
    typeof rawWindowDays === "number"
      ? rawWindowDays
      : typeof rawWindowDays === "object" &&
          rawWindowDays !== null &&
          "days" in rawWindowDays &&
          typeof rawWindowDays.days === "number"
        ? rawWindowDays.days
        : 3;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-text text-xl font-bold sm:text-2xl">
          System Overview
        </h1>
        <p className="text-muted text-xs sm:text-sm">
          Platform health metrics, moderation queues, and catalog control.
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Users Card */}
        <Card className="glass rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)]">
          <div className="flex items-center justify-between">
            <span className="text-muted text-xs font-medium tracking-wider uppercase">
              Users
            </span>
            <Users className="text-accent-fg h-4 w-4" />
          </div>
          <div className="font-heading text-text mt-2 text-2xl font-bold tabular-nums">
            {stats.totalUsers.toLocaleString()}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-muted">{stats.suspendedUsers} suspended</span>
            <Link
              href="/admin/users"
              className="text-accent-fg inline-flex items-center gap-1 font-semibold hover:underline"
            >
              <span>Manage</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </Card>

        {/* Catalog Card */}
        <Card className="glass rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)]">
          <div className="flex items-center justify-between">
            <span className="text-muted text-xs font-medium tracking-wider uppercase">
              Catalog Titles
            </span>
            <Film className="text-cyan h-4 w-4" />
          </div>
          <div className="font-heading text-text mt-2 text-2xl font-bold tabular-nums">
            {stats.totalTitles.toLocaleString()}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-muted">
              {stats.publishableTitles} live • {stats.adminLockedTitles} locked
            </span>
            <Link
              href="/admin/catalog"
              className="text-cyan inline-flex items-center gap-1 font-semibold hover:underline"
            >
              <span>Catalog</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </Card>

        {/* Reports Card */}
        <Card className="glass rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)]">
          <div className="flex items-center justify-between">
            <span className="text-muted text-xs font-medium tracking-wider uppercase">
              Pending Reports
            </span>
            <AlertTriangle className="text-danger h-4 w-4" />
          </div>
          <div className="font-heading text-text mt-2 text-2xl font-bold tabular-nums">
            {stats.pendingReports}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-muted">
              {stats.pendingReports > 0 ? "Action required" : "Queue clear"}
            </span>
            <Link
              href="/admin/reports"
              className="text-danger inline-flex items-center gap-1 font-semibold hover:underline"
            >
              <span>Review</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </Card>

        {/* News Submissions Card */}
        <Card className="glass rounded-[var(--radius-card)] border p-4 shadow-[inset_0_1px_0_var(--glass-highlight)]">
          <div className="flex items-center justify-between">
            <span className="text-muted text-xs font-medium tracking-wider uppercase">
              Pending News
            </span>
            <Newspaper className="text-purple h-4 w-4" />
          </div>
          <div className="font-heading text-text mt-2 text-2xl font-bold tabular-nums">
            {stats.pendingNews}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-muted">
              {stats.pendingNews > 0 ? "Awaiting review" : "Up to date"}
            </span>
            <Link
              href="/admin/news"
              className="text-purple inline-flex items-center gap-1 font-semibold hover:underline"
            >
              <span>Moderate</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </Card>
      </div>

      {/* Quick Launch & Guidance */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="glass space-y-3 rounded-[var(--radius-card)] p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]">
          <h2 className="font-heading text-text flex items-center gap-2 text-sm font-bold tracking-wider uppercase">
            <ShieldAlert className="text-accent-fg h-4 w-4" />
            Moderation Protocol
          </h2>
          <ul className="text-text-secondary space-y-2 text-xs">
            <li className="flex items-start gap-2">
              <span className="bg-accent-soft text-accent-fg rounded-full px-2 py-0.5 font-mono text-[10px] font-bold">
                1
              </span>
              <span>
                <strong>Reports Queue</strong>: Review reported user accounts,
                reviews, posts, collections, or chat messages. Resolving or
                dismissing marks the report handled.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="bg-accent-soft text-accent-fg rounded-full px-2 py-0.5 font-mono text-[10px] font-bold">
                2
              </span>
              <span>
                <strong>Suspensions</strong>: Suspending an account blocks all
                writing actions (posts, reviews, ratings, messages, follows,
                news) while keeping viewing and login intact.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="bg-accent-soft text-accent-fg rounded-full px-2 py-0.5 font-mono text-[10px] font-bold">
                3
              </span>
              <span>
                <strong>Content Deletion</strong>: Admins can delete any
                user&apos;s review, post, collection, or chat message directly
                from the Content tab or Reports queue.
              </span>
            </li>
          </ul>
        </Card>

        <Card className="glass space-y-3 rounded-[var(--radius-card)] p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]">
          <h2 className="font-heading text-text flex items-center gap-2 text-sm font-bold tracking-wider uppercase">
            <Lock className="text-cyan h-4 w-4" />
            Catalog Readiness & Locking
          </h2>
          <ul className="text-text-secondary space-y-2 text-xs">
            <li className="flex items-start gap-2">
              <CheckCircle className="text-cyan mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>Publishable Toggle</strong>: Controls whether a title
                appears to public users. Dev-only imported titles default to
                unpublished. Flip this on to take a title live.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Lock className="text-amber mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>
                  Admin Lock (
                  <code className="font-mono text-[11px]">is_admin_locked</code>
                  )
                </strong>
                : Set automatically whenever an admin edits a title. The batch
                importer will never overwrite locked titles on future
                re-imports.
              </span>
            </li>
          </ul>
        </Card>
      </div>

      {/* Settings: platform switches first, then older feature settings */}
      <div className="space-y-2 pt-2">
        <h2 className="font-heading text-text text-lg font-bold">Settings</h2>
        <p className="text-muted text-xs sm:text-sm">
          Feature switches and tuning. New features start switched off.
        </p>
      </div>

      <PlatformFeaturesSetting initialFeatures={platformFeatures} />

      {/* Global Feature Switches */}
      <div className="space-y-4">
        <CommentsFeatureSwitch initialEnabled={commentsEnabled} />
        <CollectionsDirectoryFeatureSwitch
          initialEnabled={collectionsDirEnabled}
        />
        <SocialProofFeatureSwitch initialEnabled={socialProofEnabled} />
        <SeoIndexingSetting initialEnabled={seoIndexingEnabled} />
        <PermalinkPagesSetting initialEnabled={permalinkPagesEnabled} />
        <TasteCircleSetting
          initialConfig={tasteCircleConfigRes.value}
          initialDiagnostics={tasteDiagnosticsRes}
        />
        <TasteCardSetting initialConfig={tasteCardConfigRes.value} />
        <BadgesSetting initialConfig={badgesConfigRes.value} />
        <AcademySetting initialConfig={academyConfigRes.value} />
        <FeedOrderingSettings
          initialPrioritizeFollowing={prioritizeFollowing}
          initialUnseenWindowDays={unseenWindowDays}
        />
        <GuestFeedPreviewSetting initialCount={guestFeedPreviewCount} />
      </div>
    </div>
  );
}
