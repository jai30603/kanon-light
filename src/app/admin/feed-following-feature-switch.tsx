"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import { Users, Power, Loader2, CheckCircle2 } from "lucide-react";

export function FeedFollowingTabFeatureSwitch({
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
        key: "feed_following_tab_enabled",
        value: { enabled: nextState },
      });

      if (res.success) {
        toast({
          title: `Following Feed Tab ${nextState ? "Enabled" : "Disabled"}`,
          description: nextState
            ? "Users can now toggle between Following and Discover feeds."
            : "Following tab disabled. Kanongram timeline falls back to Discover.",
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
    <Card className="border-border bg-surface p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="bg-surface-2 border-border/80 text-text mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-text font-display text-sm font-semibold">
                Following Feed Tab
              </h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  enabled
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-surface-2 text-muted"
                }`}
              >
                {enabled && <CheckCircle2 className="h-2.5 w-2.5" />}
                {enabled ? "Active" : "Disabled"}
              </span>
            </div>
            <p className="text-muted mt-1 text-xs">
              Controls whether the &quot;Following&quot; timeline tab is
              available. When disabled, only Discover is shown and all requests
              fall back to Discover.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant={enabled ? "primary" : "secondary"}
          size="sm"
          onClick={handleToggle}
          disabled={isUpdating}
          className="shrink-0 gap-1.5 self-start sm:self-auto"
        >
          {isUpdating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Power className="h-3.5 w-3.5" />
          )}
          <span>{enabled ? "Disable Tab" : "Enable Tab"}</span>
        </Button>
      </div>
    </Card>
  );
}

