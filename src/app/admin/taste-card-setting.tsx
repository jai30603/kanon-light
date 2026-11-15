"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import { CreditCard, Power, Loader2, Save } from "lucide-react";
import type { TasteCardConfig } from "@/lib/validation/settings";

export function TasteCardSetting({
  initialConfig,
}: {
  initialConfig: TasteCardConfig;
}) {
  const { toast } = useToast();
  const [config, setConfig] = React.useState<TasteCardConfig>(initialConfig);
  const [isUpdating, setIsUpdating] = React.useState(false);

  const handleToggle = async () => {
    const nextEnabled = !config.enabled;
    const nextConfig = { ...config, enabled: nextEnabled };
    setConfig(nextConfig);
    setIsUpdating(true);

    try {
      const res = await updateAppSettingAction({
        key: "taste_card_config",
        value: nextConfig,
      });

      if (res.success) {
        toast({
          title: `Taste Cards ${nextEnabled ? "Enabled" : "Disabled"}`,
          description: nextEnabled
            ? "Users can now generate and export their personalized Taste Card at /card."
            : "Taste Card generation is temporarily disabled for users.",
          type: nextEnabled ? "success" : "info",
        });
      } else {
        setConfig(config); // rollback
        toast({
          title: "Failed to update Taste Card setting",
          description: res.error || "Please try again.",
          type: "danger",
        });
      }
    } catch {
      setConfig(config);
      toast({
        title: "Network error",
        description: "Failed to communicate with server.",
        type: "danger",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);

    try {
      const res = await updateAppSettingAction({
        key: "taste_card_config",
        value: config,
      });

      if (res.success) {
        toast({
          title: "Taste Card Settings Saved",
          description: `Minimum rating threshold updated to ${config.minRatings} ratings.`,
          type: "success",
        });
      } else {
        toast({
          title: "Failed to save settings",
          description: res.error || "Please check the values and try again.",
          type: "danger",
        });
      }
    } catch {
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
    <Card className="border-border bg-surface-2 text-text rounded-[var(--radius-card)] border p-6 transition-colors">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="text-text-secondary h-5 w-5" />
            <h3 className="font-display text-text text-base font-semibold">
              Taste Cards Generator (/card)
            </h3>
          </div>
          <Button
            type="button"
            variant={config.enabled ? "primary" : "secondary"}
            size="sm"
            onClick={handleToggle}
            disabled={isUpdating}
            className="rounded-full"
          >
            {isUpdating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Power className="h-3.5 w-3.5" />
            )}
            <span>{config.enabled ? "Disable Feature" : "Enable Feature"}</span>
          </Button>
        </div>

        <p className="text-text-secondary text-sm">
          Allows users to generate, customize, and export high-resolution
          shareable images summarizing their personal taste, ratings, and top
          genres.
        </p>

        <div className="pt-1">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                config.enabled ? "bg-emerald-500" : "bg-neutral-500"
              }`}
            />
            <span className="text-text text-sm font-medium">
              Status:{" "}
              {config.enabled ? "Active" : "Disabled (Kill Switch Active)"}
            </span>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-3 pt-2">
          <div className="max-w-xs">
            <label className="text-muted block text-xs font-medium">
              Minimum Ratings to Unlock (/card)
            </label>
            <Input
              type="number"
              min={3}
              max={100}
              value={config.minRatings}
              onChange={(e) =>
                setConfig({
                  ...config,
                  minRatings: parseInt(e.target.value, 10) || 10,
                })
              }
              className="border-border bg-surface text-text mt-1 text-xs"
            />
            <span className="text-muted mt-1 block text-[11px]">
              Users need at least this many publishable ratings to generate a
              Taste Card (bounds: 3–100, default: 10).
            </span>
          </div>

          <div className="pt-2">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={config.publicPageEnabled ?? false}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    publicPageEnabled: e.target.checked,
                  })
                }
                className="border-border text-accent-fg focus:ring-ring h-4 w-4 rounded"
              />
              <span className="text-text text-xs font-medium">
                Enable Public Card Pages (/u/[username]/card)
              </span>
            </label>
            <span className="text-muted mt-1 block text-[11px]">
              Allows public viewing of viewer-agnostic taste cards via dedicated
              URLs.
            </span>
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              disabled={isUpdating}
              className="rounded-full"
            >
              {isUpdating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Save Configuration</span>
            </Button>
          </div>
        </form>
      </div>
    </Card>
  );
}
