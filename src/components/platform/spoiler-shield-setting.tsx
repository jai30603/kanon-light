"use client";

import * as React from "react";
import { ShieldCheck } from "lucide-react";
import { setSpoilerShieldAction } from "@/features/platform/extras-actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";

/** Settings → Privacy: the spoiler shield switch. */
export function SpoilerShieldSetting({
  initialEnabled,
}: {
  initialEnabled: boolean;
}) {
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [enabled, setEnabled] = React.useState(initialEnabled);
  const [pending, setPending] = React.useState(false);

  function toggle(next: boolean) {
    requireAuth(async () => {
      setEnabled(next);
      setPending(true);
      const res = await setSpoilerShieldAction({ enabled: next });
      setPending(false);
      if (!res.success) {
        setEnabled(!next);
        toast({ title: res.error || "Couldn't save", type: "danger" });
      }
    });
  }

  return (
    <div className="border-border bg-surface mt-6 rounded-[var(--radius-card)] border p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-text flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck
              aria-hidden="true"
              className="text-accent-fg h-4 w-4"
            />
            Spoiler shield
          </p>
          <p className="text-text-secondary max-w-md text-xs">
            Hide other people&apos;s spoiler reviews on titles you haven&apos;t
            marked completed. A note shows how many were hidden.
          </p>
        </div>
        <label className="relative inline-flex shrink-0 cursor-pointer items-center select-none">
          <input
            type="checkbox"
            aria-label="Spoiler shield"
            checked={enabled}
            disabled={pending}
            onChange={(e) => toggle(e.target.checked)}
            className="peer sr-only"
          />
          <div className="bg-surface-2 after:bg-text after:border-border peer-checked:bg-primary peer border-border peer-checked:after:border-primary-foreground peer-checked:after:bg-primary-foreground peer-focus-visible:ring-ring h-6 w-11 rounded-full border peer-focus-visible:ring-2 after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:border after:transition-all after:content-[''] peer-checked:after:translate-x-full"></div>
        </label>
      </div>
    </div>
  );
}
