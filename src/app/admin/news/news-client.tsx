"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  approveNewsItemAction,
  rejectNewsItemAction,
} from "@/features/admin/news";
import {
  CheckCircle,
  XCircle,
  ExternalLink,
  Loader2,
  Clock,
} from "lucide-react";
import { safeExternalHref } from "@/lib/urls";

export interface PendingNewsRow {
  id: string;
  headline: string;
  excerpt: string | null;
  sourceName: string;
  sourceUrl: string | null;
  submittedBy: string | null;
  createdAt: Date;
}

export interface NewsClientProps {
  initialNews: PendingNewsRow[];
}

export function AdminNewsClient({ initialNews }: NewsClientProps) {
  const { toast } = useToast();
  const [items, setItems] = React.useState<PendingNewsRow[]>(initialNews);
  const [actionInProgress, setActionInProgress] = React.useState<string | null>(
    null
  );

  const handleApprove = async (id: string, headline: string) => {
    setActionInProgress(id);
    try {
      const res = await approveNewsItemAction(id);
      if (res.success) {
        toast({
          title: `Approved dispatch: "${headline.slice(0, 40)}..."`,
          description: "Dispatch is now visible on the public news feed.",
          type: "success",
        });
        setItems((prev) => prev.filter((item) => item.id !== id));
      } else {
        toast({ title: res.error || "Failed to approve news", type: "danger" });
      }
    } catch {
      toast({ title: "Network error", type: "danger" });
    } finally {
      setActionInProgress(null);
    }
  };

  const handleReject = async (id: string, headline: string) => {
    setActionInProgress(id);
    try {
      const res = await rejectNewsItemAction(id);
      if (res.success) {
        toast({
          title: `Rejected dispatch: "${headline.slice(0, 40)}..."`,
          type: "info",
        });
        setItems((prev) => prev.filter((item) => item.id !== id));
      } else {
        toast({ title: res.error || "Failed to reject news", type: "danger" });
      }
    } catch {
      toast({ title: "Network error", type: "danger" });
    } finally {
      setActionInProgress(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-muted flex items-center justify-between font-mono text-xs">
        <span>{items.length} pending submissions awaiting review</span>
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="border-border bg-surface-2 text-muted rounded-[var(--radius-card)] border py-12 text-center">
            <CheckCircle className="mx-auto h-6 w-6 text-emerald-400" />
            <h3 className="text-text mt-2 text-sm font-semibold">
              News queue is clean
            </h3>
            <p className="text-muted mt-1 text-xs">
              All community-submitted dispatches have been moderated.
            </p>
          </div>
        ) : (
          items.map((item) => {
            const isBusy = actionInProgress === item.id;

            return (
              <div
                key={item.id}
                className="border-border bg-surface-2 space-y-3 rounded-[var(--radius-card)] border p-5 transition-colors"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="max-w-3xl space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="border-purple/30 bg-purple/10 text-purple rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase">
                        Community Submission
                      </span>
                      <span className="text-muted flex items-center gap-1 font-mono text-[11px]">
                        <Clock className="h-3 w-3" />
                        {new Date(item.createdAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "numeric",
                        })}
                      </span>
                    </div>

                    <h3 className="font-heading text-text text-sm font-bold sm:text-base">
                      {item.headline}
                    </h3>

                    {item.excerpt && (
                      <p className="text-text-secondary text-xs leading-relaxed">
                        {item.excerpt}
                      </p>
                    )}

                    <div className="text-muted flex flex-wrap items-center gap-3 pt-1 text-xs">
                      <span>
                        Source:{" "}
                        <strong className="text-text">{item.sourceName}</strong>
                      </span>
                      {(() => {
                        const safeHref = safeExternalHref(item.sourceUrl);
                        return safeHref ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer nofollow ugc"
                            className="text-accent-fg inline-flex items-center gap-1 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>View Source Article</span>
                          </a>
                        ) : null;
                      })()}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 pt-2 sm:pt-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleApprove(item.id, item.headline)}
                      className="rounded-full border-emerald-500/40 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/10"
                    >
                      {isBusy ? (
                        <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle className="mr-1 h-3.5 w-3.5" />
                      )}
                      Approve
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleReject(item.id, item.headline)}
                      className="text-muted hover:text-danger hover:bg-danger/10 rounded-full text-xs font-semibold"
                    >
                      <XCircle className="mr-1 h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
