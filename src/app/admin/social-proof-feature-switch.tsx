"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import { Users, Power, Loader2, CheckCircle2 } from "lucide-react";

export function SocialProofFeatureSwitch({
  initialEnabled,
}: {
  initialEnabled: boolean;
}) {
  const { toast } = useToast();
  const [enabled, setEnabled] = React.useState(initialEnabled);
  const [isUpdating, setIsUpdating] = React.useState(false);

  const handleToggle = async () => {
    const nextState = !enabled;
    setEnabled(nextState);
    setIsUpdating(true);

    try {
      const res = await updateAppSettingAction({
        key: "social_proof_enabled",
        value: { enabled: nextState },
      });

      if (res.success) {
        toast({
          title: `Social Proof ${nextState ? "Enabled" : "Disabled"}`,
          description: nextState
            ? "Social proof badges ('Liked by people you follow') are now visible across titles, collections, reviews, and posts."
            : "Social proof badges are now globally disabled and hidden.",
          type: nextState ? "success" : "info",
        });
      } else {
        setEnabled(!nextState); // Rollback
        toast({
          title: "Failed to update switch",
          description: res.error || "Please try again.",
          type: "danger",
        });
      }
    } catch {
      setEnabled(!nextState); // Rollback
      toast({
        title: "Network error",
        description: "Failed to communicate with server.",
        type: "danger",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Card className="glass flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)] sm:flex-row sm:items-center">
      <div className="flex items-start gap-3.5">
        <div className="bg-surface-2 border-border/80 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
          <Users className="text-accent-fg h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-text font-display text-sm font-semibold tracking-wide">
              Social Proof Engine
            </h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                enabled
                  ? "bg-primary/10 text-accent-fg border-primary/20 border"
                  : "bg-surface-2 text-muted border-border border"
              }`}
            >
              {enabled ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  Active
                </>
              ) : (
                "Disabled"
              )}
            </span>
          </div>
          <p className="text-muted mt-1 text-xs">
            Controls &ldquo;Liked by people you follow&rdquo; social proof
            across titles, collections, reviews, and Kanongram posts. Missing
            row defaults to enabled.
          </p>
        </div>
      </div>

      <Button
        variant={enabled ? "outline" : "primary"}
        size="sm"
        disabled={isUpdating}
        onClick={handleToggle}
        className="w-full shrink-0 sm:w-auto"
      >
        {isUpdating ? (
          <>
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            Updating...
          </>
        ) : enabled ? (
          <>
            <Power className="text-danger mr-1.5 h-3.5 w-3.5" />
            Disable Social Proof
          </>
        ) : (
          <>
            <Power className="text-primary-foreground mr-1.5 h-3.5 w-3.5" />
            Enable Social Proof
          </>
        )}
      </Button>
    </Card>
  );
}
