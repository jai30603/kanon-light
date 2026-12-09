"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { adminPublishAllTitlesAction } from "@/features/admin/catalog";

const PHRASE = "PUBLISH ALL";

/** One-step switch to make every catalog title public. Needs a typed phrase. */
export function PublishAllCard() {
  const router = useRouter();
  const { toast } = useToast();
  const [phrase, setPhrase] = React.useState("");
  const [pending, setPending] = React.useState(false);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (phrase !== PHRASE) return;
    setPending(true);
    try {
      const res = await adminPublishAllTitlesAction(phrase);
      if (res.success) {
        toast({
          title: `Published ${res.data?.published ?? 0} titles`,
          type: "success",
        });
        setPhrase("");
        router.refresh();
      } else {
        toast({ title: res.error || "Publishing failed", type: "danger" });
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      aria-labelledby="publish-all-heading"
      className="border-border bg-surface rounded-[var(--radius-card)] border p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="bg-accent-soft text-accent-fg flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <Globe2 aria-hidden="true" className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <h2
            id="publish-all-heading"
            className="font-heading text-text text-sm font-bold"
          >
            Publish the whole catalog
          </h2>
          <p className="text-text-secondary text-xs">
            Makes every dev-only title public in one step. You can still
            unpublish single titles below. Recorded in the moderation log.
          </p>
        </div>
      </div>
      <form
        onSubmit={handlePublish}
        className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <label htmlFor="publish-all-phrase" className="sr-only">
          Type {PHRASE} to confirm
        </label>
        <Input
          id="publish-all-phrase"
          value={phrase}
          onChange={(e) => setPhrase(e.target.value)}
          placeholder={`Type ${PHRASE} to confirm`}
          autoComplete="off"
          className="text-base sm:max-w-xs sm:text-xs"
        />
        <Button
          type="submit"
          size="sm"
          disabled={phrase !== PHRASE || pending}
          className="rounded-full"
        >
          {pending ? "Publishing..." : "Publish all"}
        </Button>
      </form>
    </section>
  );
}
