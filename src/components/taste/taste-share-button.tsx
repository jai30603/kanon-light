"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { CreatePostDialog } from "@/components/feed/create-post-dialog";
import { Share2 } from "lucide-react";

export interface TasteShareButtonProps {
  shareText: string;
  enabled?: boolean;
}

export function TasteShareButton({
  shareText,
  enabled = true,
}: TasteShareButtonProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  if (!enabled || !shareText) {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
        className="gap-1.5 text-xs font-semibold"
      >
        <Share2 className="text-accent-fg h-3.5 w-3.5" />
        Share to Kanongram
      </Button>

      <CreatePostDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        initialText={shareText}
        initialMode="text_post"
      />
    </>
  );
}
