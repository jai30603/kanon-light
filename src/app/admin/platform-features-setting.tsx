"use client";

import * as React from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import {
  PLATFORM_FEATURES,
  allPlatformFeatures,
  type PlatformFeatureKey,
  type PlatformFeatures,
} from "@/features/platform/features";
import { cn } from "@/lib/utils";

const GROUPS = Array.from(new Set(PLATFORM_FEATURES.map((f) => f.group)));

/**
 * One card for every Platform v2 switch. Each switch saves immediately and
 * rolls back on failure. "Turn all on" exists so the owner can try the whole
 * platform in one click.
 */
export function PlatformFeaturesSetting({
  initialFeatures,
}: {
  initialFeatures: PlatformFeatures;
}) {
  const { toast } = useToast();
  const [features, setFeatures] = React.useState(initialFeatures);
  const [saving, setSaving] = React.useState<string | null>(null);

  const save = async (next: PlatformFeatures, label: string) => {
    const previous = features;
    setFeatures(next);
    setSaving(label);
    try {
      const res = await updateAppSettingAction({
        key: "platform_features",
        value: next,
      });
      if (!res.success) {
        setFeatures(previous);
        toast({
          title: "Could not save",
          description: res.error || "Please try again.",
          type: "danger",
        });
      }
    } catch {
      setFeatures(previous);
      toast({
        title: "Network error",
        description: "Could not reach the server.",
        type: "danger",
      });
    } finally {
      setSaving(null);
    }
  };

  const toggle = (key: PlatformFeatureKey) =>
    save({ ...features, [key]: !features[key] }, key);

  const onCount = PLATFORM_FEATURES.filter((f) => features[f.key]).length;

  return (
    <section
      aria-labelledby="platform-features-heading"
      className="glass space-y-5 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="bg-accent-soft text-accent-fg mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="platform-features-heading"
              className="font-heading text-text text-sm font-bold"
            >
              Platform features
            </h2>
            <p className="text-muted text-xs">
              {onCount} of {PLATFORM_FEATURES.length} on. Migration
              0035_platform_v2.sql must be applied before turning on anything
              except covers.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={saving !== null}
            onClick={() =>
              save(
                {
                  ...allPlatformFeatures(false),
                  realCovers: features.realCovers,
                },
                "all-off"
              )
            }
          >
            Turn all off
          </Button>
          <Button
            size="sm"
            disabled={saving !== null}
            onClick={() => save(allPlatformFeatures(true), "all-on")}
          >
            {saving === "all-on" ? (
              <Loader2
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : null}
            Turn all on
          </Button>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {GROUPS.map((group) => (
          <div key={group} className="space-y-2">
            <h3 className="eyebrow">{group}</h3>
            <ul className="space-y-2">
              {PLATFORM_FEATURES.filter((f) => f.group === group).map((f) => {
                const on = features[f.key];
                const id = `pf-${f.key}`;
                return (
                  <li
                    key={f.key}
                    className="border-border bg-surface-2/60 flex items-start justify-between gap-3 rounded-xl border p-3"
                  >
                    <div className="min-w-0">
                      <label
                        htmlFor={id}
                        className="text-text block cursor-pointer text-sm font-semibold"
                      >
                        {f.label}
                      </label>
                      <p className="text-muted text-xs">{f.description}</p>
                    </div>
                    <button
                      id={id}
                      type="button"
                      role="switch"
                      aria-checked={on}
                      data-feature={f.key}
                      disabled={saving !== null}
                      onClick={() => toggle(f.key)}
                      className={cn(
                        "focus-visible:ring-ring relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60",
                        on
                          ? "bg-primary border-primary/40"
                          : "bg-surface border-border-strong"
                      )}
                    >
                      <span className="sr-only">{on ? "On" : "Off"}</span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "bg-text inline-block h-5 w-5 rounded-full shadow transition-transform",
                          on
                            ? "bg-primary-foreground translate-x-6"
                            : "translate-x-1"
                        )}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
