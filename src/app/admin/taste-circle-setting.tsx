"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import {
  Sparkles,
  Power,
  Loader2,
  Save,
  BarChart3,
  AlertCircle,
  FlaskConical,
} from "lucide-react";
import type { TasteCircleConfig } from "@/lib/validation/settings";
import type { TasteDiagnosticsResult } from "@/features/taste/diagnostics";
import { runTasteValidationAction } from "@/features/taste/actions";
import type { TasteValidationResult } from "@/features/taste/validation";

export function TasteCircleSetting({
  initialConfig,
  initialDiagnostics,
  initialValidationResult,
}: {
  initialConfig: TasteCircleConfig;
  initialDiagnostics?: TasteDiagnosticsResult;
  initialValidationResult?: TasteValidationResult;
}) {
  const { toast } = useToast();
  const [config, setConfig] = React.useState<TasteCircleConfig>(initialConfig);
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [isValidating, setIsValidating] = React.useState(false);
  const [validationResult, setValidationResult] =
    React.useState<TasteValidationResult | null>(
      initialValidationResult ?? null
    );
  const [cooldownRemaining, setCooldownRemaining] = React.useState(0);

  React.useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const timer = setInterval(() => {
      setCooldownRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownRemaining]);

  const handleRunValidation = async () => {
    if (isValidating || cooldownRemaining > 0) return;
    setIsValidating(true);
    try {
      const res = await runTasteValidationAction();
      if (res.success && res.data) {
        setValidationResult(res.data);
        setCooldownRemaining(60);
        if (res.data.status === "ready") {
          toast({
            title: "Validation Complete",
            description: `Analyzed ${res.data.sampleSize} pairs against shuffled baseline. Suggested threshold: ${res.data.suggestedThreshold}%.`,
            type: "success",
          });
        } else {
          toast({
            title: "Not Enough Data Yet",
            description: res.data.reason,
            type: "info",
          });
        }
      } else {
        toast({
          title: "Validation Failed",
          description: res.error || "Failed to run validation.",
          type: "danger",
        });
        if (res.error?.includes("recently")) {
          setCooldownRemaining(30);
        }
      }
    } catch {
      toast({
        title: "Network Error",
        description: "Failed to communicate with server.",
        type: "danger",
      });
    } finally {
      setIsValidating(false);
    }
  };

  const handleToggle = async () => {
    const nextEnabled = !config.enabled;
    const nextConfig = { ...config, enabled: nextEnabled };
    setConfig(nextConfig);
    setIsUpdating(true);

    try {
      const res = await updateAppSettingAction({
        key: "taste_circle_config",
        value: nextConfig,
      });

      if (res.success) {
        toast({
          title: `Taste Circle ${nextEnabled ? "Enabled" : "Disabled"}`,
          description: nextEnabled
            ? "Taste Circle matching engine is active for eligible users."
            : "Taste Circle matching engine is now disabled (kill switch active).",
          type: nextEnabled ? "success" : "info",
        });
      } else {
        setConfig(config); // rollback
        toast({
          title: "Failed to update Taste Circle setting",
          description: res.error || "Please try again.",
          type: "danger",
        });
      }
    } catch {
      setConfig(config); // rollback
      toast({
        title: "Network error",
        description: "Failed to communicate with server.",
        type: "danger",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSaveParameters = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);

    try {
      const res = await updateAppSettingAction({
        key: "taste_circle_config",
        value: config,
      });

      if (res.success) {
        toast({
          title: "Taste Circle Configuration Saved",
          description:
            "Matching thresholds and rating gates have been updated.",
          type: "success",
        });
      } else {
        toast({
          title: "Failed to save configuration",
          description: res.error || "Please try again.",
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
    <Card className="flex flex-col justify-between p-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="text-text-secondary h-5 w-5" />
            <h3 className="text-text font-display text-base font-semibold">
              Taste Circle Matching Engine
            </h3>
          </div>
          <Button
            type="button"
            variant={config.enabled ? "primary" : "secondary"}
            size="sm"
            onClick={handleToggle}
            disabled={isUpdating}
            className="flex items-center gap-1.5 rounded-full"
          >
            {isUpdating ? (
              <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
            ) : (
              <Power className="h-3.5 w-3.5" />
            )}
            <span>{config.enabled ? "Disable Engine" : "Enable Engine"}</span>
          </Button>
        </div>

        <p className="text-text-secondary text-sm">
          Master kill switch and tuning thresholds for pairwise verdict scoring,
          rating gates, and cache invalidation windows.
        </p>

        <div className="pt-1">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                config.enabled ? "bg-emerald-500" : "bg-zinc-500"
              }`}
            />
            <span className="text-text text-sm font-medium">
              Status:{" "}
              {config.enabled
                ? "Active (Engine Computing Matches)"
                : "Disabled (Engine Returns Off)"}
            </span>
          </div>
        </div>

        <form onSubmit={handleSaveParameters} className="space-y-3 pt-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="text-muted block text-xs font-medium">
                Min Shared Titles
              </label>
              <Input
                type="number"
                min={1}
                max={50}
                value={config.minShared}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    minShared: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-muted block text-xs font-medium">
                Min Type Shared
              </label>
              <Input
                type="number"
                min={1}
                max={20}
                value={config.minTypeShared}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    minTypeShared: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-muted block text-xs font-medium">
                Min Match %
              </label>
              <Input
                type="number"
                min={0}
                max={100}
                value={config.minMatchPercent}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    minMatchPercent: parseInt(e.target.value, 10) || 0,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-muted block text-xs font-medium">
                Baseline % (b)
              </label>
              <Input
                type="number"
                min={0}
                max={100}
                value={config.baselinePercent}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    baselinePercent: parseInt(e.target.value, 10) || 0,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-muted block text-xs font-medium">
                Gate Ratings
              </label>
              <Input
                type="number"
                min={1}
                max={50}
                value={config.gateRatings}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    gateRatings: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-muted block text-xs font-medium">
                Goal Ratings
              </label>
              <Input
                type="number"
                min={1}
                max={100}
                value={config.goalRatings}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    goalRatings: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-muted block text-xs font-medium">
                Cache Window (mins)
              </label>
              <Input
                type="number"
                min={1}
                max={1440}
                value={config.cacheMinutes}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    cacheMinutes: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-muted block text-xs font-medium">
                Twin Min Match %
              </label>
              <Input
                type="number"
                min={50}
                max={100}
                value={config.twinMinPercent ?? 85}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    twinMinPercent: parseInt(e.target.value, 10) || 50,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-muted block text-xs font-medium">
                Twin Min Shared
              </label>
              <Input
                type="number"
                min={5}
                max={200}
                value={config.twinMinShared ?? 25}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    twinMinShared: parseInt(e.target.value, 10) || 5,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-muted block text-xs font-medium">
                Hot Take Min Raters
              </label>
              <Input
                type="number"
                min={5}
                max={1000}
                value={config.hotTakeMinRaters ?? 20}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    hotTakeMinRaters: parseInt(e.target.value, 10) || 5,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-muted block text-xs font-medium">
                Hot Take Min Gap
              </label>
              <Input
                type="number"
                min={1}
                max={3}
                step={0.1}
                value={config.hotTakeMinGap ?? 1.5}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    hotTakeMinGap: parseFloat(e.target.value) || 1,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-text-secondary text-xs">
                Group Max Members (2-6)
              </label>
              <Input
                type="number"
                min={2}
                max={6}
                value={config.groupMaxMembers ?? 4}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    groupMaxMembers: parseInt(e.target.value, 10) || 2,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-text-secondary text-xs">
                Notify Cooldown Days (1-30)
              </label>
              <Input
                type="number"
                min={1}
                max={30}
                value={config.notifyCooldownDays ?? 7}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    notifyCooldownDays: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="mt-1 text-xs"
              />
            </div>
            <div className="flex items-end">
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={isUpdating}
                className="w-full text-xs"
              >
                <Save className="mr-1 h-3.5 w-3.5" />
                Save Tuning
              </Button>
            </div>
          </div>

          <p className="text-muted text-[11px] leading-relaxed">
            Taste Twin thresholds (min match %, shared count), Hot Takes
            thresholds (min raters, verdict gap), and Group Circles maximum
            members. Low values (e.g. 5 shared titles, 2 group members) are for
            testing only.
          </p>

          {/* Feature toggles */}
          <div className="border-border/60 flex flex-wrap items-center gap-6 border-t pt-3">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={config.notificationsEnabled ?? true}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    notificationsEnabled: e.target.checked,
                  })
                }
                className="accent-primary rounded"
              />
              <span className="text-text text-xs font-medium">
                Match Notifications
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={config.groupEnabled ?? true}
                onChange={(e) =>
                  setConfig({ ...config, groupEnabled: e.target.checked })
                }
                className="accent-primary rounded"
              />
              <span className="text-text text-xs font-medium">
                Group Circles
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={config.twinEnabled ?? true}
                onChange={(e) =>
                  setConfig({ ...config, twinEnabled: e.target.checked })
                }
                className="accent-primary rounded"
              />
              <span className="text-text text-xs font-medium">
                Taste Twin Badge
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={config.hotTakesEnabled ?? true}
                onChange={(e) =>
                  setConfig({ ...config, hotTakesEnabled: e.target.checked })
                }
                className="accent-primary rounded"
              />
              <span className="text-text text-xs font-medium">
                Hot Takes Section
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={config.summaryEnabled ?? true}
                onChange={(e) =>
                  setConfig({ ...config, summaryEnabled: e.target.checked })
                }
                className="accent-primary rounded"
              />
              <span className="text-text text-xs font-medium">
                Shared Taste Summary
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={config.shareEnabled ?? true}
                onChange={(e) =>
                  setConfig({ ...config, shareEnabled: e.target.checked })
                }
                className="accent-primary rounded"
              />
              <span className="text-text text-xs font-medium">
                Share to Kanongram
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={config.circleEnabled ?? false}
                onChange={(e) =>
                  setConfig({ ...config, circleEnabled: e.target.checked })
                }
                className="accent-primary rounded"
              />
              <span className="text-text text-xs font-medium">Circle View</span>
            </label>
          </div>
          <p className="text-muted text-[11px] leading-relaxed">
            Circle View: Turn on once you are happy with how matches look.
          </p>
        </form>

        {/* Diagnostics & Match Distribution */}
        {initialDiagnostics && (
          <div className="border-border mt-2 space-y-3 border-t pt-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="text-text-secondary h-4 w-4" />
              <h4 className="font-display text-text text-sm font-semibold">
                Engine Diagnostics & Privacy-Safe Aggregates
              </h4>
            </div>

            {initialDiagnostics.status === "migration_not_applied" && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-400">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{initialDiagnostics.message}</span>
              </div>
            )}

            {initialDiagnostics.status === "ready" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  <div className="border-border bg-surface-2 rounded-xl border p-2.5">
                    <span className="text-muted block text-[11px]">
                      Eligible Users
                    </span>
                    <span className="text-text text-sm font-bold tabular-nums">
                      {initialDiagnostics.data.eligibleUsersCount.toLocaleString()}
                    </span>
                  </div>
                  <div className="border-border bg-surface-2 rounded-xl border p-2.5">
                    <span className="text-muted block text-[11px]">
                      At/Above Gate ({config.gateRatings}+ ratings)
                    </span>
                    <span className="text-text text-sm font-bold tabular-nums">
                      {initialDiagnostics.data.usersAtOrAboveGateCount.toLocaleString()}
                    </span>
                  </div>
                  <div className="border-border bg-surface-2 rounded-xl border p-2.5">
                    <span className="text-muted block text-[11px]">
                      Low Variety Users
                    </span>
                    <span className="text-text text-sm font-bold tabular-nums">
                      {initialDiagnostics.data.lowVarietyUsersCount.toLocaleString()}
                    </span>
                  </div>
                  <div className="border-border bg-surface-2 rounded-xl border p-2.5">
                    <span className="text-muted block text-[11px]">
                      Cached Pairs
                    </span>
                    <span className="text-text text-sm font-bold tabular-nums">
                      {initialDiagnostics.data.cachedPairsCount.toLocaleString()}
                    </span>
                  </div>
                  <div className="border-border bg-surface-2 rounded-xl border p-2.5">
                    <span className="text-muted block text-[11px]">
                      Opted In (Notifs)
                    </span>
                    <span className="text-text text-sm font-bold tabular-nums">
                      {initialDiagnostics.data.usersOptedInToMatchNotificationsCount?.toLocaleString() ??
                        0}
                    </span>
                  </div>
                </div>

                {/* Match % Distribution Histogram */}
                <div>
                  <span className="text-muted mb-1.5 block text-[11px] font-medium">
                    Match Percentage Distribution (10-point buckets)
                  </span>
                  <div className="grid grid-cols-10 gap-1 text-center">
                    {initialDiagnostics.data.histogram.map((b) => (
                      <div
                        key={b.bucket}
                        className="border-border bg-surface-2 rounded-lg border px-0.5 py-1.5"
                      >
                        <div className="text-muted truncate text-[10px]">
                          {b.bucket}
                        </div>
                        <div className="text-text mt-0.5 text-xs font-bold tabular-nums">
                          {b.count}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Statistical Validation Tool */}
        <div className="border-border mt-2 space-y-3 border-t pt-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <FlaskConical className="text-text-secondary mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <h4 className="font-display text-text text-sm font-semibold">
                  Match Validation Tool (Real vs Shuffled Baseline)
                </h4>
                <p className="text-muted text-[11px] leading-relaxed">
                  Validates scoring by comparing real user pairs against a
                  randomized baseline where verdicts are permuted across titles.
                  If most shuffled pairs also score above the threshold, the
                  threshold is too low.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleRunValidation}
              disabled={isValidating || cooldownRemaining > 0}
              className="shrink-0 self-start sm:self-center"
            >
              {isValidating ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Running...
                </>
              ) : cooldownRemaining > 0 ? (
                `Cooldown (${cooldownRemaining}s)`
              ) : (
                <>
                  <FlaskConical className="mr-1.5 h-3.5 w-3.5" />
                  Run validation
                </>
              )}
            </Button>
          </div>

          {/* Validation Output States */}
          {validationResult &&
            validationResult.status === "not_enough_data" && (
              <div className="border-border bg-surface-2 space-y-2 rounded-xl border p-3">
                <div className="text-text flex items-start gap-2 text-xs">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <div className="space-y-1">
                    <span className="text-text block font-semibold">
                      Not enough data yet
                    </span>
                    <p className="text-muted text-[11px] leading-relaxed">
                      {validationResult.reason}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="border-border bg-surface rounded-lg border p-2 text-center">
                    <span className="text-muted block text-[10px]">
                      Users with 10+ ratings
                    </span>
                    <span className="text-text text-xs font-bold tabular-nums">
                      {validationResult.usersWithTenRatingsCount} / 50 required
                    </span>
                  </div>
                  <div className="border-border bg-surface rounded-lg border p-2 text-center">
                    <span className="text-muted block text-[10px]">
                      Qualifying shared pairs
                    </span>
                    <span className="text-text text-xs font-bold tabular-nums">
                      {validationResult.qualifyingPairsCount} / 200 required
                    </span>
                  </div>
                </div>
              </div>
            )}

          {validationResult && validationResult.status === "ready" && (
            <div className="border-border bg-surface-2 space-y-3 rounded-xl border p-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="border-border bg-surface rounded-lg border p-2">
                  <span className="text-muted block text-[10px]">
                    Sample Size
                  </span>
                  <span className="text-text text-xs font-bold tabular-nums">
                    {validationResult.sampleSize} pairs
                  </span>
                </div>
                <div className="border-border bg-surface rounded-lg border p-2">
                  <span className="text-muted block text-[10px]">
                    Real At/Above {validationResult.minMatchPercent}%
                  </span>
                  <span className="text-accent-fg text-xs font-bold tabular-nums">
                    {(
                      validationResult.realShareAtOrAboveMinMatch * 100
                    ).toFixed(1)}
                    %
                  </span>
                </div>
                <div className="border-border bg-surface rounded-lg border p-2">
                  <span className="text-muted block text-[10px]">
                    Shuffled At/Above {validationResult.minMatchPercent}%
                  </span>
                  <span className="text-text-secondary text-xs font-bold tabular-nums">
                    {(
                      validationResult.shuffledShareAtOrAboveMinMatch * 100
                    ).toFixed(1)}
                    %
                  </span>
                </div>
                <div className="border-border bg-surface rounded-lg border p-2">
                  <span className="text-muted block text-[10px]">
                    Suggested Threshold (≤5% noise)
                  </span>
                  <span className="text-accent-fg text-xs font-bold tabular-nums">
                    {validationResult.suggestedThreshold}%
                  </span>
                </div>
              </div>

              {/* Side-by-side histogram */}
              <div>
                <span className="text-muted mb-1.5 block text-[11px] font-medium">
                  Real vs Shuffled Distribution (10-point buckets)
                </span>
                <div className="grid grid-cols-5 gap-1.5 text-center sm:grid-cols-10">
                  {validationResult.histogram.map((b) => (
                    <div
                      key={b.bucket}
                      className="border-border bg-surface space-y-0.5 rounded-lg border px-1 py-1.5"
                    >
                      <div className="text-muted truncate font-mono text-[10px]">
                        {b.bucket}
                      </div>
                      <div
                        className="text-accent-fg text-[11px] font-bold tabular-nums"
                        title={`Real: ${b.realCount} (${b.realPercent}%)`}
                      >
                        {b.realPercent}%
                      </div>
                      <div
                        className="text-text-secondary text-[10px] tabular-nums"
                        title={`Shuffled: ${b.shuffledCount} (${b.shuffledPercent}%)`}
                      >
                        {b.shuffledPercent}%
                      </div>
                    </div>
                  ))}
                </div>
                <div className="text-muted mt-1.5 flex items-center justify-end gap-3 text-[10px]">
                  <span className="flex items-center gap-1">
                    <span className="bg-primary h-2 w-2 rounded-full" /> Real
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="bg-text-secondary h-2 w-2 rounded-full" />{" "}
                    Shuffled (noise)
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
