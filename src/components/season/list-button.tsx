"use client";

import * as React from "react";
import { Check, Plus } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { setLibraryStatusAction } from "@/features/library/actions";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<string, string> = {
  watching: "Watching",
  completed: "Completed",
  plan_to: "Planned",
  on_hold: "On hold",
  dropped: "Dropped",
};

/**
 * One tap puts a show on the viewer's list as Plan to watch. Once it is on
 * the list this only shows the status, which is changed on the title page.
 */
export function ListButton({
  titleId,
  titleName,
  status,
  onAdded,
  compact = false,
  className,
}: {
  titleId: string;
  titleName: string;
  status: string | null;
  onAdded: (titleId: string) => void;
  /** Icon only, for rows and posters. */
  compact?: boolean;
  className?: string;
}) {
  const { requireAuth } = useRequireAuth();
  const { toast } = useToast();
  const [pending, startTransition] = React.useTransition();

  if (status) {
    return (
      <span
        className={cn(
          "bg-surface text-accent-fg border-border-strong inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold",
          className
        )}
      >
        <Check aria-hidden="true" className="h-3.5 w-3.5" />
        {STATUS_LABEL[status] ?? "In list"}
      </span>
    );
  }

  const add = () =>
    requireAuth(() => {
      startTransition(async () => {
        const res = await setLibraryStatusAction({
          titleId,
          status: "plan_to",
        });
        if (!res.success) {
          toast({
            title: res.error || "Couldn't add it to your list",
            type: "danger",
          });
          return;
        }
        onAdded(titleId);
        toast({ title: "Added to your plan to watch list", type: "success" });
      });
    });

  return (
    <button
      type="button"
      onClick={add}
      disabled={pending}
      aria-label={`Add ${titleName} to your list`}
      className={cn(
        "focus-visible:ring-ring border-border-strong bg-surface text-text-soft hover:border-border-hover hover:text-accent-fg inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 disabled:opacity-60",
        compact ? "min-w-11" : "px-5",
        className
      )}
    >
      <Plus aria-hidden="true" className="h-4 w-4" />
      {!compact && "Add to list"}
    </button>
  );
}

/** Shows added in this visit count as planned without reloading the page. */
export function useAddedToList() {
  const [added, setAdded] = React.useState<ReadonlySet<string>>(new Set());
  const markAdded = React.useCallback(
    (id: string) => setAdded((prev) => new Set(prev).add(id)),
    []
  );
  return { added, markAdded };
}
