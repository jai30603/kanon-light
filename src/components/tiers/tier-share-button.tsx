"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { toPng } from "html-to-image";
import type { TierDef } from "@/db/schema/platform";
import { tierFill } from "@/features/tiers/rules";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils";

export interface TierShareButtonProps {
  name: string;
  username: string;
  tiers: TierDef[];
  items: Array<{ title: string; tierKey: string; position: number }>;
}

/**
 * Downloads the tier list as a PNG. The image is typographic only (title
 * names, no cover art), so it never carries poster images off the site.
 */
export function TierShareButton({
  name,
  username,
  tiers,
  items,
}: TierShareButtonProps) {
  const { toast } = useToast();
  const ref = React.useRef<HTMLDivElement>(null);
  const [busy, setBusy] = React.useState(false);

  async function download() {
    if (!ref.current) return;
    setBusy(true);
    try {
      await document.fonts?.ready;
      const dataUrl = await toPng(ref.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      const link = document.createElement("a");
      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 40);
      link.download = `kanon-tier-list-${slug || "share"}.png`;
      link.href = dataUrl;
      link.click();
      toast({ title: "Image saved", type: "success" });
    } catch (err) {
      logger.error("Tier list export failed", err);
      toast({ title: "Couldn't make the image", type: "danger" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        className="rounded-full"
        onClick={download}
        disabled={busy}
      >
        <Download aria-hidden="true" className="h-4 w-4" />
        {busy ? "Making image..." : "Download image"}
      </Button>
      <div
        aria-hidden="true"
        className="export-theme"
        style={{
          position: "fixed",
          left: "-9999px",
          top: "-9999px",
          pointerEvents: "none",
        }}
      >
        <div
          ref={ref}
          className="bg-background text-text w-[1080px] space-y-6 p-12"
          style={{
            fontFamily:
              'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          }}
        >
          <div className="flex items-end justify-between gap-6">
            <h1 className="font-heading text-text min-w-0 text-5xl font-black tracking-tight wrap-anywhere">
              {name}
            </h1>
            <p className="text-text-secondary shrink-0 text-xl">@{username}</p>
          </div>
          <div className="border-border overflow-hidden rounded-3xl border">
            {tiers.map((tier, i) => {
              const row = items
                .filter((it) => it.tierKey === tier.key)
                .sort((a, b) => a.position - b.position);
              return (
                <div
                  key={tier.key}
                  className="bg-surface border-border flex min-h-[96px] border-b last:border-b-0"
                >
                  <div
                    className={cn(
                      "font-heading flex w-32 shrink-0 items-center justify-center p-3 text-center text-3xl font-black",
                      tierFill(i)
                    )}
                  >
                    {tier.label}
                  </div>
                  <div className="flex flex-1 flex-wrap content-center gap-2 p-3">
                    {row.map((it) => (
                      <span
                        key={it.title}
                        className="bg-surface-2 border-border text-text max-w-full rounded-full border px-4 py-2 text-lg font-semibold wrap-anywhere"
                      >
                        {it.title}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="font-heading text-gradient-brand text-right text-2xl font-black tracking-[0.2em]">
            KANON LIGHT
          </p>
        </div>
      </div>
    </>
  );
}
