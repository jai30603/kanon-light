"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import { Sparkles, Power, Loader2, CheckCircle2, Calendar } from "lucide-react";

export function FeedOrderingSettings({
  initialPrioritizeFollowing,
  initialUnseenWindowDays,
}: {
  initialPrioritizeFollowing: boolean;
  initialUnseenWindowDays: number;
}) {
  const { toast } = useToast();
  const [prioritizeFollowing, setPrioritizeFollowing] = React.useState(
    initialPrioritizeFollowing
  );
  const [unseenWindowDays, setUnseenWindowDays] = React.useState(
    initialUnseenWindowDays
  );
  const [daysInput, setDaysInput] = React.useState(
    String(initialUnseenWindowDays)
  );
  const [isUpdatingToggle, setIsUpdatingToggle] = React.useState(false);
  const [isUpdatingDays, setIsUpdatingDays] = React.useState(false);

  const handleTogglePrioritize = async () => {
    const nextState = !prioritizeFollowing;
    setPrioritizeFollowing(nextState);
    setIsUpdatingToggle(true);

    try {
      const res = await updateAppSettingAction({
        key: "feed_prioritize_following",
        value: { enabled: nextState },
      });

      if (res.success) {
        toast({
          title: `Following Prioritization ${nextState ? "Enabled" : "Disabled"}`,
          description: nextState
            ? "Timeline orders unseen posts from followed users first."
            : "Timeline uses pure newest-first ordering for all users.",
          type: nextState ? "success" : "info",
        });
      } else {
        setPrioritizeFollowing(!nextState); // Rollback
        toast({
          title: "Failed to update setting",
          description: res.error || "Please try again.",
          type: "danger",
        });
      }
    } catch {
      setPrioritizeFollowing(!nextState);
      toast({
        title: "Network error",
        description: "Failed to communicate with server.",
        type: "danger",
      });
    } finally {
      setIsUpdatingToggle(false);
    }
  };

  const handleSaveDays = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(daysInput, 10);
    if (isNaN(parsed) || parsed < 1 || parsed > 30) {
      toast({
        title: "Invalid value",
        description: "Unseen window days must be an integer between 1 and 30.",
        type: "danger",
      });
      return;
    }

    setIsUpdatingDays(true);
    try {
      const res = await updateAppSettingAction({
        key: "feed_unseen_window_days",
        value: parsed,
      });

      if (res.success) {
        setUnseenWindowDays(parsed);
        toast({
          title: "Unseen Window Updated",
          description: `Timeline unseen window set to ${parsed} day${parsed === 1 ? "" : "s"}.`,
          type: "success",
        });
      } else {
        setDaysInput(String(unseenWindowDays));
        toast({
          title: "Failed to update window",
          description: res.error || "Please try again.",
          type: "danger",
        });
      }
    } catch {
      setDaysInput(String(unseenWindowDays));
      toast({
        title: "Network error",
        description: "Failed to communicate with server.",
        type: "danger",
      });
    } finally {
      setIsUpdatingDays(false);
    }
  };

  return (
    <Card className="border-border bg-surface space-y-5 p-5">
      {/* 1. Prioritize Following Toggle */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="bg-surface-2 border-border/80 text-text mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-text font-display text-sm font-semibold">
                Unseen Followed Posts Priority
              </h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  prioritizeFollowing
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-surface-2 text-muted"
                }`}
              >
                {prioritizeFollowing && (
                  <CheckCircle2 className="h-2.5 w-2.5" />
                )}
                {prioritizeFollowing ? "Active" : "Disabled"}
              </span>
            </div>
            <p className="text-muted mt-1 text-xs">
              When enabled, unseen posts from users the viewer follows appear
              first, followed by the &quot;You&apos;re all caught up&quot;
              divider. When disabled, Kanongram is pure newest-first for
              everyone.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant={prioritizeFollowing ? "primary" : "secondary"}
          size="sm"
          onClick={handleTogglePrioritize}
          disabled={isUpdatingToggle}
          className="shrink-0 gap-1.5 self-start sm:self-auto"
        >
          {isUpdatingToggle ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Power className="h-3.5 w-3.5" />
          )}
          <span>{prioritizeFollowing ? "Enabled" : "Disabled"}</span>
        </Button>
      </div>

      {/* 2. Unseen Window Days */}
      <div className="border-border/80 flex flex-col justify-between gap-4 border-t pt-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="bg-surface-2 border-border/80 text-text mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border">
            <Calendar className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-text font-display text-sm font-semibold">
              Kanongram Unseen Window (Days)
            </h3>
            <p className="text-muted mt-1 text-xs">
              Maximum age of posts considered &quot;unseen&quot; (1–30 days).
              Default is 3 days.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveDays} className="flex items-center gap-2">
          <Input
            type="number"
            min={1}
            max={30}
            value={daysInput}
            onChange={(e) => setDaysInput(e.target.value)}
            disabled={isUpdatingDays}
            className="w-20 text-center font-mono text-sm"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={isUpdatingDays || daysInput === String(unseenWindowDays)}
          >
            {isUpdatingDays ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              "Save"
            )}
          </Button>
        </form>
      </div>
    </Card>
  );
}
