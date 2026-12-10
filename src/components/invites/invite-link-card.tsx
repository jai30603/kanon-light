"use client";

import * as React from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

/** Shows the viewer's invite link with copy and share buttons. */
export function InviteLinkCard({
  path,
  siteUrl,
}: {
  path: string;
  /** Configured production URL, or null to use the current origin. */
  siteUrl: string | null;
}) {
  const { toast } = useToast();
  const origin = React.useSyncExternalStore(
    subscribe,
    getOrigin,
    getServerOrigin
  );
  const url = `${siteUrl ?? origin}${path}`;
  const [copied, setCopied] = React.useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Couldn't copy. Select the link instead.",
        type: "danger",
      });
    }
  }

  async function share() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({
        title: "Compare your taste with me on Kanon Light",
        text: "See how close our anime and manga taste is.",
        url,
      });
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        toast({ title: "Couldn't share", type: "danger" });
      }
    }
  }

  return (
    <div className="glass space-y-4 rounded-[var(--radius-card)] border p-5">
      <label className="text-text text-sm font-semibold" htmlFor="invite-url">
        Your invite link
      </label>
      <input
        id="invite-url"
        readOnly
        value={url}
        onFocus={(e) => e.currentTarget.select()}
        className="border-border bg-surface-2 text-text focus-visible:ring-ring w-full rounded-xl border px-3 py-2.5 font-mono text-base focus:outline-none focus-visible:ring-2 sm:text-sm"
      />
      <div className="flex flex-wrap gap-2">
        <Button className="rounded-full" onClick={copy}>
          {copied ? (
            <Check aria-hidden="true" className="h-4 w-4" />
          ) : (
            <Copy aria-hidden="true" className="h-4 w-4" />
          )}
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button variant="secondary" className="rounded-full" onClick={share}>
          <Share2 aria-hidden="true" className="h-4 w-4" /> Share
        </Button>
      </div>
    </div>
  );
}
