"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { submitReportAction } from "@/features/admin/reports";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { Loader2, AlertOctagon } from "lucide-react";

export interface ReportDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  targetType:
    | "user"
    | "review"
    | "post"
    | "collection"
    | "message"
    | "news_item"
    | "comment";
  targetId: string;
  targetLabel?: string;
}

export function ReportDialog({
  isOpen,
  onOpenChange,
  targetType,
  targetId,
  targetLabel,
}: ReportDialogProps) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [reason, setReason] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      toast({
        title: "Please enter a reason for your report.",
        type: "danger",
      });
      return;
    }

    requireAuth(async () => {
      setIsSubmitting(true);
      try {
        const res = await submitReportAction({
          targetType,
          targetId,
          reason: trimmed,
        });

        if (res.success) {
          toast({
            title: "Report submitted",
            description: "Thank you for helping keep the Kanon community safe.",
            type: "success",
          });
          setReason("");
          onOpenChange(false);
        } else {
          toast({
            title: "Could not submit report",
            description: res.error || "Please try again later.",
            type: "danger",
          });
        }
      } catch {
        toast({
          title: "Submission failed",
          description: "An unexpected network error occurred.",
          type: "danger",
        });
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-surface-2 max-w-md rounded-[var(--radius-card)] border p-6 shadow-xl">
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-2">
            <AlertOctagon className="text-danger h-5 w-5" />
            <DialogTitle className="font-heading text-text text-base font-bold">
              Report {targetType.replace("_", " ")}
            </DialogTitle>
          </div>
          <DialogDescription className="text-muted text-xs">
            {targetLabel ? (
              <span>
                Reporting: <strong className="text-text">{targetLabel}</strong>
                .{" "}
              </span>
            ) : null}
            Provide details on why this violates community guidelines
            (harassment, spam, spoilers without warning, inappropriate content).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="report-reason"
              className="text-text-secondary text-xs font-medium"
            >
              Reason (max 500 characters)
            </label>
            <Textarea
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={4}
              placeholder="Explain the issue clearly..."
              className="border-border bg-surface text-text placeholder:text-muted rounded-xl text-xs"
              required
            />
            <div className="text-muted text-right font-mono text-[10px]">
              {reason.length}/500
            </div>
          </div>

          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="rounded-full text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting || !reason.trim()}
              className="bg-danger-fill hover:bg-danger-fill/90 rounded-full text-xs font-semibold text-white"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Report"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
