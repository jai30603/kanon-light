"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import { Eye, Loader2, Save } from "lucide-react";

export function GuestFeedPreviewSetting({
  initialCount,
}: {
  initialCount: number;
}) {
  const { toast } = useToast();
  const [count, setCount] = React.useState<number>(initialCount);
  const [inputVal, setInputVal] = React.useState<string>(String(initialCount));
  const [isUpdating, setIsUpdating] = React.useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(inputVal, 10);
    if (isNaN(parsed) || parsed < 0 || parsed > 20) {
      toast({
        title: "Invalid Preview Count",
        description: "Please enter an integer between 0 and 20.",
        type: "danger",
      });
      return;
    }

    setIsUpdating(true);
    try {
      const res = await updateAppSettingAction({
        key: "guest_feed_preview_count",
        value: { count: parsed },
      });

      if (res.success) {
        setCount(parsed);
        toast({
          title: "Guest Kanongram Preview Updated",
          description: `Logged-out guests will now see at most ${parsed} posts before the lock panel.`,
          type: "success",
        });
      } else {
        toast({
          title: "Failed to update setting",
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

  const hasChanged = parseInt(inputVal, 10) !== count;

  return (
    <Card className="glass flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border p-5 shadow-[inset_0_1px_0_var(--glass-highlight)] sm:flex-row sm:items-center">
      <div className="flex items-start gap-3.5">
        <div className="bg-surface-2 border-border/80 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
          <Eye className="text-accent-fg h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-text font-display text-sm font-semibold tracking-wide">
              Guest Kanongram Preview Limit
            </h3>
            <span className="bg-primary/10 text-accent-fg border-primary/20 inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold">
              {count} {count === 1 ? "post" : "posts"}
            </span>
          </div>
          <p className="text-muted mt-1 text-xs">
            Controls how many timeline posts logged-out visitors can preview
            before the &ldquo;Log in to see more&rdquo; lock panel appears (0 to
            20, default 4). Setting to 0 shows only the lock panel.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="flex items-center gap-2.5 sm:shrink-0"
      >
        <div className="w-24">
          <Input
            type="number"
            min={0}
            max={20}
            step={1}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            disabled={isUpdating}
            className="text-center font-mono text-xs"
            aria-label="Guest Kanongram preview count"
          />
        </div>
        <Button
          type="submit"
          variant={hasChanged ? "primary" : "outline"}
          size="sm"
          disabled={isUpdating || !hasChanged}
          className="gap-1.5"
        >
          {isUpdating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>Save</span>
        </Button>
      </form>
    </Card>
  );
}
