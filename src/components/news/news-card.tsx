"use client";

import type { NewsItemDTO } from "@/features/news/queries";
import { Card } from "@/components/ui/card";
import { UserAvatar } from "@/components/ui/avatar";
import {
  Globe,
  Newspaper,
  ExternalLink,
  Clock,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { cn, formatRelativeTime } from "@/lib/utils";
import { safeExternalHref } from "@/lib/urls";

interface NewsCardProps {
  item: NewsItemDTO;
  className?: string;
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  isModeration?: boolean;
}

export function NewsCard({
  item,
  className,
  onApprove,
  onReject,
  isModeration = false,
}: NewsCardProps) {
  const isRss = item.sourceType === "rss";
  const isAdmin = item.sourceType === "admin";
  const isUser = item.sourceType === "user";

  const safeHref = safeExternalHref(item.sourceUrl);

  // Extract clean domain for external links
  let domain = "";
  if (safeHref) {
    try {
      const url = new URL(safeHref);
      domain = url.hostname.replace(/^www\./, "");
    } catch {
      domain = item.sourceName;
    }
  }

  return (
    <Card
      className={cn(
        "glass hover:border-border/80 rounded-[var(--radius-card)] shadow-[inset_0_1px_0_var(--glass-highlight)] transition-colors",
        className
      )}
    >
      <div className="space-y-3.5 p-4 sm:p-5">
        {/* Header Row */}
        <div className="border-border/40 flex items-center justify-between gap-3 border-b pb-3">
          {/* Submitter or Source Lockup */}
          {isRss ? (
            <div className="flex min-w-0 items-center gap-2">
              <div className="border-cyan/30 bg-cyan/10 text-cyan flex h-7 w-7 shrink-0 items-center justify-center rounded-full border">
                <Globe className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-text block truncate text-xs font-semibold">
                    {item.sourceName}
                  </span>
                  <span className="border-cyan/30 bg-cyan/10 text-cyan rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase">
                    RSS
                  </span>
                </div>
                <div className="text-muted flex items-center gap-1 font-mono text-[10px]">
                  <Clock className="h-2.5 w-2.5" />
                  <span>{formatRelativeTime(item.publishedAt)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              {item.author ? (
                <Link
                  href={`/u/${item.author.username}`}
                  className="group flex min-w-0 items-center gap-2 focus:outline-none"
                >
                  <UserAvatar
                    username={item.author.username}
                    avatarColor={item.author.avatarColor || undefined}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-text group-hover:text-accent-fg block truncate text-xs font-semibold transition-colors">
                        {item.author.displayName || item.author.username}
                      </span>
                      {isAdmin && (
                        <span className="border-accent-fg/40 bg-accent-soft text-accent-fg flex items-center gap-0.5 rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          <span>Official</span>
                        </span>
                      )}
                    </div>
                    <span className="text-muted block truncate font-mono text-[10px]">
                      @{item.author.username} •{" "}
                      {formatRelativeTime(item.publishedAt)}
                    </span>
                  </div>
                </Link>
              ) : (
                <div className="flex min-w-0 items-center gap-2">
                  <div className="border-accent-fg/30 bg-accent-soft text-accent-fg flex h-7 w-7 shrink-0 items-center justify-center rounded-full border">
                    <Newspaper className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-text block truncate text-xs font-semibold">
                        {item.sourceName}
                      </span>
                      {isAdmin && (
                        <span className="border-accent-fg/40 bg-accent-soft text-accent-fg rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase">
                          Official
                        </span>
                      )}
                    </div>
                    <span className="text-muted block truncate font-mono text-[10px]">
                      {formatRelativeTime(item.publishedAt)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Right badge: Status or Type Indicator */}
          <div className="shrink-0">
            {isModeration && (
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase",
                  item.status === "pending"
                    ? "border-amber/40 bg-amber/10 text-amber"
                    : item.status === "approved"
                      ? "border-success/40 bg-success/10 text-success"
                      : "border-danger/40 bg-danger/10 text-danger"
                )}
              >
                {item.status}
              </span>
            )}
            {!isModeration && (
              <span className="text-muted border-border/60 bg-surface-2 rounded-full border px-2.5 py-0.5 font-mono text-[10px]">
                {isRss ? "Aggregated" : isUser ? "Community" : "Announcement"}
              </span>
            )}
          </div>
        </div>

        {/* Content Area: Left-aligned, no nested boxes */}
        <div className="space-y-2">
          {safeHref ? (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              className="group flex items-start justify-between gap-2 focus:outline-none"
            >
              <h3 className="text-text group-hover:text-accent-fg text-base leading-snug font-semibold transition-colors sm:text-lg">
                {item.headline}
              </h3>
              <ExternalLink className="text-muted group-hover:text-accent-fg mt-1 h-4 w-4 shrink-0 transition-colors" />
            </a>
          ) : (
            <h3 className="text-text text-base leading-snug font-semibold sm:text-lg">
              {item.headline}
            </h3>
          )}

          {item.excerpt && (
            <p className="text-text-secondary line-clamp-3 text-xs leading-relaxed sm:text-sm">
              {item.excerpt}
            </p>
          )}
        </div>

        {/* Footer Row */}
        <div className="border-border/40 flex flex-wrap items-center justify-between gap-2.5 border-t pt-3">
          <div className="text-muted flex items-center gap-2 font-mono text-[11px]">
            {isRss ? (
              <span>via {item.sourceName}</span>
            ) : safeHref ? (
              <span>Source: {domain}</span>
            ) : (
              <span>Kanon Official Dispatch</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isModeration && item.status === "pending" && (
              <>
                {onReject && (
                  <button
                    type="button"
                    onClick={() => onReject(item.id)}
                    className="border-danger/40 bg-surface-2 text-danger hover:bg-danger/10 cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors"
                  >
                    Reject
                  </button>
                )}
                {onApprove && (
                  <button
                    type="button"
                    onClick={() => onApprove(item.id)}
                    className="border-primary bg-primary text-primary-foreground cursor-pointer rounded-full border px-3.5 py-1 text-xs font-bold transition-opacity hover:opacity-90"
                  >
                    Approve
                  </button>
                )}
              </>
            )}

            {safeHref && (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
                className="border-border/80 bg-surface-2/70 text-text hover:text-accent-fg hover:bg-surface-2 flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors"
              >
                <span>Read Original</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
