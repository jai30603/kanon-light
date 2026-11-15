"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Link as LinkIcon, Check } from "lucide-react";
import { useToast } from "@/components/ui/toast";

export function CopyInviteButton() {
  const [copied, setCopied] = React.useState(false);
  const { toast } = useToast();

  const handleCopy = async () => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SITE_URL || "";
    const inviteUrl = `${origin.replace(/\/$/, "")}/signup`;

    try {
      if (typeof navigator !== "undefined" && navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteUrl);
      }
      setCopied(true);
      toast({
        title: "Invite link copied",
        description: "Share it with friends to discover your taste matches.",
        type: "success",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Could not copy link",
        description: inviteUrl,
        type: "info",
      });
    }
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={handleCopy}
      className="gap-2 rounded-full font-medium"
      aria-label="Copy invite link"
    >
      {copied ? (
        <>
          <Check className="text-accent-fg h-4 w-4" aria-hidden="true" />
          <span>Copied!</span>
        </>
      ) : (
        <>
          <LinkIcon className="text-muted h-4 w-4" aria-hidden="true" />
          <span>Copy invite link</span>
        </>
      )}
    </Button>
  );
}
