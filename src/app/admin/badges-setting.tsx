"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import {
  Award,
  Power,
  Loader2,
  Save,
  Medal,
  Trophy,
  Sparkles,
  Star,
  Crown,
  Flame,
  ShieldCheck,
} from "lucide-react";
import type { BadgesConfig } from "@/lib/validation/settings";
import {
  BADGE_DEFINITIONS,
  BADGE_KEYS,
  type BadgeKey,
  type BadgeIconName,
} from "@/features/badges/definitions";

const ICON_MAP: Record<
  BadgeIconName,
  React.ComponentType<{ className?: string }>
> = {
  Award,
  Medal,
  Trophy,
  Sparkles,
  Star,
  Crown,
  Flame,
  ShieldCheck,
};

export function BadgesSetting({
  initialConfig,
}: {
  initialConfig: BadgesConfig;
}) {
  const { toast } = useToast();
  const [config, setConfig] = React.useState<BadgesConfig>(initialConfig);
  const [isUpdating, setIsUpdating] = React.useState(false);

  // Format foundingCutoff for <input type="date"> (YYYY-MM-DD)
  const [cutoffDate, setCutoffDate] = React.useState<string>(() => {
    if (!initialConfig.foundingCutoff) return "";
    try {
      return initialConfig.foundingCutoff.slice(0, 10);
    } catch {
      return "";
    }
  });

  const handleToggle = async () => {
    const nextEnabled = !config.enabled;
    const nextConfig = { ...config, enabled: nextEnabled };
    setConfig(nextConfig);
    setIsUpdating(true);

    try {
      const res = await updateAppSettingAction({
        key: "badges_config",
        value: nextConfig,
      });

      if (res.success) {
        toast({
          title: `Badges System ${nextEnabled ? "Enabled" : "Disabled"}`,
          description: nextEnabled
            ? "Badges system is now active. Badges will be evaluated and displayed."
            : "Badges system is temporarily disabled.",
          type: nextEnabled ? "success" : "info",
        });
      } else {
        setConfig(config); // rollback
        toast({
          title: "Failed to update Badges setting",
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

  const handleToggleBadgeAwarding = (key: BadgeKey) => {
    const isCurrentlyDisabled = config.disabledKeys.includes(key);
    const nextDisabledKeys = isCurrentlyDisabled
      ? config.disabledKeys.filter((k) => k !== key)
      : [...config.disabledKeys, key];

    setConfig({
      ...config,
      disabledKeys: nextDisabledKeys,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);

    // Normalize cutoff date to ISO string or null
    let normalizedCutoff: string | null = null;
    if (cutoffDate.trim()) {
      try {
        const d = new Date(cutoffDate.trim() + "T00:00:00.000Z");
        if (!isNaN(d.getTime())) {
          normalizedCutoff = d.toISOString();
        }
      } catch {
        normalizedCutoff = null;
      }
    }

    const payload: BadgesConfig = {
      enabled: config.enabled,
      disabledKeys: config.disabledKeys,
      foundingCutoff: normalizedCutoff,
    };

    try {
      const res = await updateAppSettingAction({
        key: "badges_config",
        value: payload,
      });

      if (res.success) {
        setConfig(payload);
        toast({
          title: "Badges Settings Saved",
          description: "Badge configuration updated successfully.",
          type: "success",
        });
      } else {
        toast({
          title: "Failed to save settings",
          description: res.error || "Please check values and try again.",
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
            <Award className="text-text-secondary h-5 w-5" />
            <h3 className="font-display text-text text-base font-semibold">
              Badges V1 System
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
          Deterministic achievement badges computed from user activity (ratings,
          reviews, collections, news submissions, and founding cutoff).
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

        <form onSubmit={handleSave} className="space-y-4 pt-2">
          {/* Founding Member Cutoff */}
          <div className="border-border/60 bg-surface/50 space-y-2 rounded-xl border p-4">
            <div className="flex items-center gap-2">
              <Crown className="text-accent-fg h-4 w-4" />
              <label
                htmlFor="foundingCutoffInput"
                className="text-text font-heading text-xs font-semibold"
              >
                Founding Member Cutoff Date
              </label>
            </div>
            <div className="flex max-w-sm items-center gap-3">
              <Input
                id="foundingCutoffInput"
                type="date"
                value={cutoffDate}
                onChange={(e) => setCutoffDate(e.target.value)}
                className="border-border bg-surface text-text text-base md:text-sm"
              />
              {cutoffDate && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCutoffDate("")}
                  className="shrink-0 rounded-full"
                >
                  Clear
                </Button>
              )}
            </div>
            <p className="text-muted text-xs">
              Set once. Moving it never removes existing awards.
            </p>
          </div>

          {/* Badge Registry Toggles (Stop Awarding) */}
          <div className="space-y-2">
            <label className="text-text font-heading block text-xs font-semibold">
              Individual Badge Awarding Rules
            </label>
            <div className="border-border/60 divide-border/40 bg-surface/30 divide-y rounded-xl border">
              {BADGE_KEYS.map((key) => {
                const def = BADGE_DEFINITIONS[key];
                const IconComponent = ICON_MAP[def.icon] || Award;
                const isStopped = config.disabledKeys.includes(key);

                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="border-border/60 bg-surface text-accent-fg flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border">
                        <IconComponent className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-text font-heading truncate text-xs font-semibold">
                            {def.name}
                          </span>
                          <span className="border-border bg-surface text-muted rounded px-1.5 py-0.5 font-mono text-[10px]">
                            {def.category}
                          </span>
                        </div>
                        <p className="text-muted truncate text-[11px]">
                          {def.description}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant={isStopped ? "danger" : "outline"}
                      size="sm"
                      onClick={() => handleToggleBadgeAwarding(key)}
                      className="h-7 shrink-0 rounded-full px-3 text-xs"
                    >
                      {isStopped ? "Stop Awarding (Active)" : "Awarding"}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isUpdating}
              className="gap-2 rounded-full"
            >
              {isUpdating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Save Badges Settings</span>
            </Button>
          </div>
        </form>
      </div>
    </Card>
  );
}
