"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  listReportsAction,
  resolveReportAction,
  dismissReportAction,
  type AdminReportRow,
} from "@/features/admin/reports";
import {
  adminDeleteReview,
  adminDeletePost,
  adminDeleteCollection,
  adminDeleteMessage,
  adminDeleteComment,
} from "@/features/admin/content";
import {
  CheckCircle,
  XCircle,
  Trash2,
  ExternalLink,
  Loader2,
  Clock,
} from "lucide-react";

export interface ReportsClientProps {
  initialReports: AdminReportRow[];
  initialTotal: number;
}

export function ReportsClient({
  initialReports,
  initialTotal,
}: ReportsClientProps) {
  const { toast } = useToast();
  const [reports, setReports] =
    React.useState<AdminReportRow[]>(initialReports);
  const [total, setTotal] = React.useState(initialTotal);
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "pending" | "resolved" | "dismissed"
  >("pending");
  const [isLoading, setIsLoading] = React.useState(false);
  const [actionInProgress, setActionInProgress] = React.useState<string | null>(
    null
  );

  const fetchReports = React.useCallback(
    async (status: "all" | "pending" | "resolved" | "dismissed") => {
      setIsLoading(true);
      try {
        const res = await listReportsAction({
          status: status === "all" ? undefined : status,
          limit: 50,
        });

        if (res.success && res.data) {
          setReports(res.data.reports);
          setTotal(res.data.total);
        } else {
          toast({
            title: res.error || "Failed to load reports",
            type: "danger",
          });
        }
      } catch {
        toast({ title: "Failed to load reports", type: "danger" });
      } finally {
        setIsLoading(false);
      }
    },
    [toast]
  );

  const handleResolve = async (reportId: string) => {
    setActionInProgress(reportId);
    try {
      const res = await resolveReportAction(reportId);
      if (res.success) {
        toast({ title: "Report marked as resolved", type: "success" });
        setReports((prev) =>
          prev.map((r) =>
            r.id === reportId
              ? { ...r, status: "resolved", resolvedAt: new Date() }
              : r
          )
        );
      } else {
        toast({
          title: res.error || "Failed to resolve report",
          type: "danger",
        });
      }
    } catch {
      toast({ title: "Network error", type: "danger" });
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDismiss = async (reportId: string) => {
    setActionInProgress(reportId);
    try {
      const res = await dismissReportAction(reportId);
      if (res.success) {
        toast({ title: "Report dismissed", type: "info" });
        setReports((prev) =>
          prev.map((r) =>
            r.id === reportId
              ? { ...r, status: "dismissed", resolvedAt: new Date() }
              : r
          )
        );
      } else {
        toast({
          title: res.error || "Failed to dismiss report",
          type: "danger",
        });
      }
    } catch {
      toast({ title: "Network error", type: "danger" });
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDeleteTargetContent = async (report: AdminReportRow) => {
    if (!confirm(`Delete reported ${report.targetType} (${report.targetId})?`))
      return;

    setActionInProgress(report.id);
    try {
      let res: { success: boolean; error?: string } = { success: false };
      if (report.targetType === "review") {
        res = await adminDeleteReview(report.targetId);
      } else if (report.targetType === "post") {
        res = await adminDeletePost(report.targetId);
      } else if (report.targetType === "collection") {
        res = await adminDeleteCollection(report.targetId);
      } else if (report.targetType === "message") {
        res = await adminDeleteMessage(report.targetId);
      } else if (report.targetType === "comment") {
        res = await adminDeleteComment(report.targetId);
      } else {
        toast({
          title: `Cannot auto-delete target type: ${report.targetType}`,
          type: "info",
        });
        setActionInProgress(null);
        return;
      }

      if (res.success) {
        toast({
          title: `Deleted reported ${report.targetType}`,
          description: "Content successfully removed by administrator.",
          type: "success",
        });
        // Auto-resolve report
        await handleResolve(report.id);
      } else {
        toast({
          title: `Failed to delete ${report.targetType}`,
          description: res.error,
          type: "danger",
        });
      }
    } catch {
      toast({ title: "Error deleting content", type: "danger" });
    } finally {
      setActionInProgress(null);
    }
  };

  const getTargetUrl = (targetType: string) => {
    if (targetType === "user") return `/admin/users`;
    if (targetType === "post") return `/feed`;
    if (targetType === "news_item") return `/admin/news`;
    return null;
  };

  return (
    <div className="space-y-4">
      {/* Status Filter Tabs */}
      <div className="flex items-center justify-between">
        <div className="border-border bg-surface flex items-center gap-1 rounded-full border p-1">
          {(["pending", "resolved", "dismissed", "all"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatusFilter(s);
                fetchReports(s);
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                statusFilter === s
                  ? "bg-primary text-primary-foreground"
                  : "text-muted hover:text-text"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="text-muted font-mono text-xs">
          Showing {reports.length} of {total} reports
        </div>
      </div>

      {/* Reports Queue */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="glass text-muted rounded-[var(--radius-card)] border py-12 text-center shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <Loader2 className="mx-auto h-5 w-5 animate-spin" />
            <span className="mt-2 block text-xs">Loading reports queue...</span>
          </div>
        ) : reports.length === 0 ? (
          <div className="glass text-muted rounded-[var(--radius-card)] border py-12 text-center shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <CheckCircle className="text-success mx-auto h-6 w-6" />
            <h3 className="text-text mt-2 text-sm font-semibold">
              No reports in queue
            </h3>
            <p className="text-muted mt-1 text-xs">
              {statusFilter === "pending"
                ? "All submitted reports have been reviewed."
                : `No reports found under status "${statusFilter}".`}
            </p>
          </div>
        ) : (
          reports.map((report) => {
            const isPending = report.status === "pending";
            const targetUrl = getTargetUrl(report.targetType);
            const isBusy = actionInProgress === report.id;

            return (
              <div
                key={report.id}
                className={`border-border bg-surface rounded-[var(--radius-card)] border p-4 transition-all ${
                  report.status === "resolved"
                    ? "opacity-75"
                    : report.status === "dismissed"
                      ? "opacity-60"
                      : ""
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    {/* Header: Target Type + Status + Timestamp */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="border-danger/40 bg-danger/10 text-danger rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                        {report.targetType.replace("_", " ")}
                      </span>

                      <span className="text-muted flex items-center gap-1 font-mono text-[11px]">
                        <Clock className="h-3 w-3" />
                        {new Date(report.createdAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "numeric",
                        })}
                      </span>

                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] capitalize ${
                          report.status === "pending"
                            ? "border-amber/40 text-amber bg-amber/10 font-bold"
                            : report.status === "resolved"
                              ? "border-success/40 bg-success/10 text-success"
                              : "border-border text-muted bg-surface-2"
                        }`}
                      >
                        {report.status}
                      </span>
                    </div>

                    {/* Report Reason */}
                    <div className="text-text bg-surface-2/60 border-border/40 max-w-2xl rounded-xl border p-2.5 font-sans text-xs leading-relaxed">
                      <strong className="text-text-secondary mb-0.5 block font-mono text-[10px] uppercase">
                        Reported Reason:
                      </strong>
                      &ldquo;{report.reason}&rdquo;
                    </div>

                    {/* Target & Reporter Meta */}
                    <div className="text-muted flex flex-wrap items-center gap-4 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span>Reported by:</span>
                        <UserAvatar
                          username={report.reporter.username}
                          avatarColor={report.reporter.avatarColor}
                          size="xs"
                        />
                        <Link
                          href={`/u/${report.reporter.username}`}
                          target="_blank"
                          className="text-text hover:text-accent-fg font-semibold"
                        >
                          @{report.reporter.username}
                        </Link>
                      </div>

                      <div className="font-mono text-[11px]">
                        Target ID:{" "}
                        <code className="text-text-secondary">
                          {report.targetId}
                        </code>
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-wrap items-center gap-1.5 sm:flex-col sm:items-end">
                    {targetUrl && (
                      <Link
                        href={targetUrl}
                        target="_blank"
                        className="border-border hover:bg-surface-2 text-text inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs transition-colors"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Inspect</span>
                      </Link>
                    )}

                    {["review", "post", "collection", "message"].includes(
                      report.targetType
                    ) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleDeleteTargetContent(report)}
                        className="text-muted hover:text-danger hover:bg-danger/10 rounded-full px-3 py-1 text-xs"
                        title="Delete target content directly"
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" />
                        Delete Content
                      </Button>
                    )}

                    {isPending && (
                      <div className="mt-1 flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleResolve(report.id)}
                          className="border-success/40 text-success hover:bg-success/10 rounded-full px-3 py-1 text-xs"
                        >
                          <CheckCircle className="mr-1 h-3.5 w-3.5" />
                          Resolve
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleDismiss(report.id)}
                          className="text-muted hover:text-text hover:bg-surface-2 rounded-full px-3 py-1 text-xs"
                        >
                          <XCircle className="mr-1 h-3.5 w-3.5" />
                          Dismiss
                        </Button>
                      </div>
                    )}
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
