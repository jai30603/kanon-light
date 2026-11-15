"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import { Globe, Power, Loader2, CheckCircle2 } from "lucide-react";

export function SeoIndexingSetting({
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
        key: "seo_indexing_enabled",
        value: { enabled: nextState },
      });

      if (res.success) {
        toast({
          title: `Search Engine Indexing ${nextState ? "Enabled" : "Disabled"}`,
          description: nextState
            ? "Public pages, eligible collections, and titles can now be indexed by search engines in production."
            : "Search engines are now globally disallowed. All pages emit noindex and robots.txt disallows crawling.",
          type: nextState ? "success" : "info",
        });
      } else {
        setEnabled(!nextState); // Rollback
        toast({
          title: "Failed to update SEO setting",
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
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="text-accent-fg h-5 w-5" />
            <h3 className="font-heading text-text font-semibold">
              Search Engine Indexing (SEO)
            </h3>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              enabled
                ? "bg-primary/10 text-accent-fg border-primary/20 border"
                : "border-border bg-surface-2 text-text-secondary border"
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
        <p className="text-text-secondary text-sm">
          Master switch for public crawler discovery. When disabled or when
          NODE_ENV is not production, robots.txt disallows all routes, every
          page emits noindex, and the sitemap is empty.
        </p>
      </div>

      <div className="border-border/60 mt-6 flex items-center justify-between border-t pt-4">
        <span className="text-muted text-xs">
          Key: <code className="font-mono">seo_indexing_enabled</code>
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
          {enabled ? "Disable Indexing" : "Enable Indexing"}
        </Button>
      </div>
    </Card>
  );
}
