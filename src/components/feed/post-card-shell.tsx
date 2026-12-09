"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import {
  MessageSquare,
  Share2,
  FolderHeart,
  Award,
  ArrowRight,
  Flag,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "motion/react";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { SharePostDialog } from "./share-post-dialog";
import { ReportDialog } from "@/components/reports/report-dialog";
import { SocialProofBadge } from "@/components/social/social-proof-badge";
import type { SocialProofDisplay } from "@/features/social-proof/rules";

export type FeedPostType =
  "review" | "verdict_share" | "collection_share" | "badge" | "text_post";

export interface PostCardShellProps {
  postId?: string;
  shareUrl?: string;
  author: {
    username: string;
    displayName?: string | null;
    avatarColor?: string | null;
  };
  createdAt: Date | string;
  postType: FeedPostType;
  footerCta?: {
    label: string;
    href: string;
    icon?: React.ReactNode;
  };
  footerExtra?: React.ReactNode;
  socialProof?: SocialProofDisplay | null;
  children: React.ReactNode;
  className?: string;
}

export function formatRelativeTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / (60 * 1000));
  const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
  const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

const postTypeStripeMap: Record<FeedPostType, string> = {
  review: "",
  verdict_share: "",
  collection_share: "",
  badge: "",
  text_post: "",
};

function PostTypeBadge({ type }: { type: FeedPostType }) {
  switch (type) {
    case "review":
      return (
        <div className="border-post-review/30 bg-post-review/10 text-post-review flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase">
          <MessageSquare className="h-3 w-3" />
          <span>Review</span>
        </div>
      );
    case "text_post":
      return (
        <div className="border-post-text/30 bg-post-text/10 text-post-text flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase">
          <MessageSquare className="h-3 w-3" />
          <span>Post</span>
        </div>
      );
    case "verdict_share":
      return (
        <div className="border-post-verdict/30 bg-post-verdict/10 text-post-verdict flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase">
          <Share2 className="h-3 w-3" />
          <span>Verdict Share</span>
        </div>
      );
    case "collection_share":
      return (
        <div className="border-post-collection/30 bg-post-collection/10 text-post-collection flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase">
          <FolderHeart className="h-3 w-3" />
          <span>Collection</span>
        </div>
      );
    case "badge":
      return (
        <div className="border-post-badge/30 bg-post-badge/10 text-post-badge flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase">
          <Award className="h-3 w-3" />
          <span>Badge</span>
        </div>
      );
    default:
      return null;
  }
}

export function PostCardShell({
  postId,
  shareUrl,
  author,
  createdAt,
  postType,
  footerCta,
  footerExtra,
  socialProof,
  children,
  className,
}: PostCardShellProps) {
  const { requireAuth } = useRequireAuth();
  const [isShareOpen, setIsShareOpen] = React.useState(false);
  const [isReportOpen, setIsReportOpen] = React.useState(false);

  return (
    <Card
      className={cn(
        "glass hover:border-border-hover hover:glow-soft rounded-[var(--radius-card)] shadow-[inset_0_1px_0_var(--glass-highlight)] transition-all duration-300",
        postTypeStripeMap[postType],
        className
      )}
    >
      <div className="space-y-4 p-4 sm:p-5">
        {/* Standardized Header: Author Info + Relative Time + Type Badge */}
        <div className="border-border/40 flex items-center justify-between gap-3 border-b pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href={`/u/${author.username}`}
              className="group focus-visible:ring-ring flex shrink-0 items-center rounded-md focus:outline-none focus-visible:ring-1"
            >
              <UserAvatar
                username={author.username}
                avatarColor={author.avatarColor || undefined}
                size="sm"
              />
            </Link>
            <div className="flex min-w-0 flex-col">
              <Link
                href={`/u/${author.username}`}
                className="text-text hover:text-accent-fg focus-visible:ring-ring block truncate text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-1"
              >
                {author.displayName || author.username}
              </Link>
              <span className="text-muted flex items-center gap-1 font-mono text-[10px]">
                <Link
                  href={`/u/${author.username}`}
                  className="hover:text-text truncate hover:underline focus-visible:outline-none"
                >
                  @{author.username}
                </Link>
                <span>•</span>
                {postId ? (
                  <Link
                    href={`/post/${postId}`}
                    className="hover:text-text shrink-0 hover:underline focus-visible:outline-none"
                  >
                    {formatRelativeTime(createdAt)}
                  </Link>
                ) : (
                  <span className="shrink-0">
                    {formatRelativeTime(createdAt)}
                  </span>
                )}
              </span>
            </div>
          </div>

          <PostTypeBadge type={postType} />
        </div>

        {/* Type-Specific Content Slot */}
        <div>{children}</div>

        {socialProof && (
          <div className="pt-1">
            <SocialProofBadge proof={socialProof} />
          </div>
        )}

        {/* Standardized Footer: Action Controls + Universal Share + Primary CTA */}
        {(footerExtra || footerCta || postId) && (
          <div className="border-border/40 flex items-center justify-between gap-3 border-t pt-3">
            <div className="flex items-center gap-2">
              {footerExtra || null}
              {postId && (
                <>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.94 }}
                    transition={{ type: "spring", stiffness: 450, damping: 20 }}
                    onClick={() => requireAuth(() => setIsShareOpen(true))}
                    className="hover:bg-surface-2 text-muted hover:text-text border-border/60 flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors"
                    aria-label="Share post"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Share</span>
                  </motion.button>
                  <SharePostDialog
                    postId={postId}
                    shareUrl={
                      shareUrl || (postId ? `/post/${postId}` : undefined)
                    }
                    isOpen={isShareOpen}
                    onOpenChange={setIsShareOpen}
                  />
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.94 }}
                    transition={{ type: "spring", stiffness: 450, damping: 20 }}
                    onClick={() => requireAuth(() => setIsReportOpen(true))}
                    className="hover:bg-surface-2 text-muted hover:text-danger flex cursor-pointer items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 text-xs font-semibold transition-colors"
                    aria-label="Report post"
                    title="Report post"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Report</span>
                  </motion.button>
                  <ReportDialog
                    isOpen={isReportOpen}
                    onOpenChange={setIsReportOpen}
                    targetType="post"
                    targetId={postId}
                    targetLabel={`Post by @${author.username}`}
                  />
                </>
              )}
            </div>

            {footerCta && (
              <Link
                href={footerCta.href}
                className="border-border/80 bg-surface-2/70 text-text hover:text-accent-fg hover:bg-surface-2 flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
              >
                <span>{footerCta.label}</span>
                {footerCta.icon || <ArrowRight className="h-3.5 w-3.5" />}
              </Link>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
