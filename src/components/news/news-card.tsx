"use client";

import * as React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { UserAvatar } from "@/components/ui/avatar";
import {
  ExternalLink,
  Globe,
  ShieldCheck,
  Newspaper,
  Clock,
} from "lucide-react";
import { formatRelativeTime } from "@/components/feed/post-card-shell";
import { cn } from "@/lib/utils";
import type { NewsItemDTO } from "@/features/news/queries";

export interface NewsCardProps {
  item: NewsItemDTO;
  className?: string;
  onApprove?: (id: string) => Promise<void>;
  onReject?: (id: string) => Promise<void>;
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

  // Semantic left stripe according to source type
  const stripeClass = isRss
    ? "border-l-[3px] !border-l-cyan"
    : isAdmin
      ? "border-l-[3px] !border-l-brand-orange"
      : "border-l-[3px] !border-l-amber";

  // Extract clean domain for external links
  let domain = "";
  if (item.sourceUrl) {
    try {
      const url = new URL(item.sourceUrl);
      domain = url.hostname.replace(/^www\./, "");
    } catch {
      domain = item.sourceName;
    }
  }

  return (
    <Card
      className={cn(
        "border-border bg-surface hover:border-border/80 rounded-none shadow-xs transition-all",
        stripeClass,
        className
      )}
    >
      <div className="space-y-3.5 p-4 sm:p-5">
        {/* Header Row */}
        <div className="border-border/40 flex items-center justify-between gap-3 border-b pb-3">
          {/* Submitter or Source Lockup */}
          {isRss ? (
            <div className="flex min-w-0 items-center gap-2">
              <div className="border-cyan/30 bg-cyan/10 text-cyan flex h-7 w-7 shrink-0 items-center justify-center rounded-none border">
                <Globe className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-text block truncate text-xs font-semibold">
                    {item.sourceName}
                  </span>
                  <span className="border-cyan/30 bg-cyan/10 text-cyan py-0.2 rounded-none border px-1.5 font-mono text-[9px] font-semibold uppercase">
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
                      <span className="text-text group-hover:text-primary block truncate text-xs font-semibold transition-colors">
                        {item.author.displayName || item.author.username}
                      </span>
                      {isAdmin && (
                        <span className="border-brand-orange/40 bg-brand-orange/15 text-brand-orange py-0.2 flex items-center gap-0.5 rounded-none border px-1.5 font-mono text-[9px] font-bold uppercase">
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
                  <div className="border-brand-orange/30 bg-brand-orange/10 text-brand-orange flex h-7 w-7 shrink-0 items-center justify-center rounded-none border">
                    <Newspaper className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-text block truncate text-xs font-semibold">
                        {item.sourceName}
                      </span>
                      {isAdmin && (
                        <span className="border-brand-orange/40 bg-brand-orange/15 text-brand-orange py-0.2 rounded-none border px-1.5 font-mono text-[9px] font-bold uppercase">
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
                  "rounded-none border px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase",
                  item.status === "pending"
                    ? "border-amber/40 bg-amber/10 text-amber"
                    : item.status === "approved"
                      ? "border-emerald/40 bg-emerald/10 text-emerald"
                      : "border-brand-red/40 bg-brand-red/10 text-brand-red"
                )}
              >
                {item.status}
              </span>
            )}
            {!isModeration && (
              <span className="text-muted border-border/60 bg-surface-2 rounded-none border px-2 py-0.5 font-mono text-[10px]">
                {isRss ? "Aggregated" : isUser ? "Community" : "Announcement"}
              </span>
            )}
          </div>
        </div>

        {/* Content Area: Left-aligned, no nested boxes */}
        <div className="space-y-2">
          {item.sourceUrl ? (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start justify-between gap-2 focus:outline-none"
            >
              <h3 className="text-text group-hover:text-primary text-base leading-snug font-semibold transition-colors sm:text-lg">
                {item.headline}
              </h3>
              <ExternalLink className="text-muted group-hover:text-primary mt-1 h-4 w-4 shrink-0 transition-colors" />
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
            ) : item.sourceUrl ? (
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
                    className="border-brand-red/40 bg-surface-2 text-brand-red hover:bg-brand-red/10 cursor-pointer rounded-none border px-2.5 py-1 text-xs font-semibold transition-colors"
                  >
                    Reject
                  </button>
                )}
                {onApprove && (
                  <button
                    type="button"
                    onClick={() => onApprove(item.id)}
                    className="border-primary bg-primary text-primary-foreground cursor-pointer rounded-none border px-3 py-1 text-xs font-bold transition-opacity hover:opacity-90"
                  >
                    Approve
                  </button>
                )}
              </>
            )}

            {item.sourceUrl && (
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="border-border/80 bg-surface-2/70 text-text hover:text-primary hover:bg-surface-2 flex cursor-pointer items-center gap-1.5 rounded-none border px-2.5 py-1 text-xs font-semibold transition-colors"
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
