"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import { FolderHeart, Power, Loader2, CheckCircle2 } from "lucide-react";

export function CollectionsDirectoryFeatureSwitch({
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
        key: "collections_directory_enabled",
        value: { enabled: nextState },
      });

      if (res.success) {
        toast({
          title: `Collections Directory ${nextState ? "Enabled" : "Disabled"}`,
          description: nextState
            ? "The public collections directory is now accessible to users."
            : "Collections directory is now disabled and hidden from visitors.",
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
        <div className="bg-accent-soft text-accent-fg mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
          <FolderHeart className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-heading text-text text-sm font-bold">
              Collections Directory
            </h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                enabled
                  ? "bg-accent-soft text-accent-fg border-accent-fg/30 border"
                  : "border-border bg-surface-2 text-muted border"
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
            Global switch for the public /collections directory. When turned
            off, individual collections remain accessible via direct link, but
            the public directory displays a maintenance notice.
          </p>
        </div>
      </div>

      <Button
        type="button"
        variant={enabled ? "outline" : "primary"}
        size="sm"
        disabled={isUpdating}
        onClick={handleToggle}
        className={`shrink-0 rounded-full text-xs font-semibold ${
          enabled
            ? "border-danger/30 text-danger hover:bg-danger/10"
            : "bg-primary text-primary-foreground hover:bg-primary-hover"
        }`}
      >
        {isUpdating ? (
          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
        ) : (
          <Power className="mr-1.5 h-3.5 w-3.5" />
        )}
        {enabled ? "Disable Directory" : "Enable Directory"}
      </Button>
    </Card>
  );
}
