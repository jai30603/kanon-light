"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import { FileText, Power, Loader2 } from "lucide-react";

export function PermalinkPagesSetting({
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
        key: "permalink_pages_enabled",
        value: { enabled: nextState },
      });

      if (res.success) {
        toast({
          title: `Standalone Permalink Pages ${nextState ? "Enabled" : "Disabled"}`,
          description: nextState
            ? "Standalone /review/[id] and /post/[id] pages are now accessible to guests and indexable."
            : "Standalone permalink pages are now disabled. Routes return 404 and are excluded from search indexing.",
          type: nextState ? "success" : "info",
        });
      } else {
        setEnabled(!nextState); // Rollback
        toast({
          title: "Failed to update permalink setting",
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
    <Card className="flex flex-col justify-between p-6">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <FileText className="text-text-secondary h-5 w-5" />
          <h3 className="text-text font-display text-base font-semibold">
            Permalink Pages
          </h3>
        </div>
        <p className="text-text-secondary text-sm">
          Standalone permalink routes for reviews (<code>/review/[id]</code>)
          and posts (<code>/post/[id]</code>). When disabled, permalink routes
          return 404 and are purged from sitemaps.
        </p>
        <div className="pt-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                enabled ? "bg-emerald-500" : "bg-zinc-500"
              }`}
            />
            <span className="text-text text-sm font-medium">
              Status:{" "}
              {enabled ? "Enabled (Routes Active)" : "Disabled (404 Not Found)"}
            </span>
          </div>
        </div>
      </div>

      <div className="border-border mt-6 flex items-center justify-between border-t pt-4">
        <span className="text-text-secondary text-xs">
          {enabled
            ? "Permalink pages serve canonical HTML to users and search bots."
            : "Permalink pages are strictly deactivated."}
        </span>
        <Button
          variant={enabled ? "outline" : "default"}
          size="sm"
          onClick={handleToggle}
          disabled={isUpdating}
          className="gap-2"
        >
          {isUpdating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Power className="h-4 w-4" />
          )}
          {enabled ? "Disable Permalinks" : "Enable Permalinks"}
        </Button>
      </div>
    </Card>
  );
}
