"use client";

import * as React from "react";
import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { toggleTitleInterestAction } from "@/features/interest/actions";

export interface FireButtonProps {
  titleId: string;
  titleName: string;
  initialTotal: number;
  initialMine: boolean;
  /** "overlay" sits on a poster; "pill" sits in a row of actions. */
  variant?: "overlay" | "pill";
  className?: string;
}

/**
 * "Interested" fire toggle for upcoming titles. Guests get the log-in
 * dialog. The count updates at once and rolls back if the server refuses.
 */
export function FireButton({
  titleId,
  titleName,
  initialTotal,
  initialMine,
  variant = "overlay",
  className,
}: FireButtonProps) {
  const { requireAuth } = useRequireAuth();
  const [state, setState] = React.useState({
    total: initialTotal,
    mine: initialMine,
  });
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  const toggle = () =>
    requireAuth(() => {
      const before = state;
      setState({
        mine: !before.mine,
        total: Math.max(0, before.total + (before.mine ? -1 : 1)),
      });
      setError(null);
      startTransition(async () => {
        const res = await toggleTitleInterestAction({ titleId });
        if (res.success && res.data) {
          setState({ mine: res.data.interested, total: res.data.total });
        } else {
          setState(before);
          setError(res.error ?? "Something went wrong.");
        }
      });
    });

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={state.mine}
      aria-label={`${state.mine ? "Remove your interest in" : "I'm interested in"} ${titleName}. ${state.total} interested.`}
      title={error ?? (state.mine ? "You're interested" : "I'm interested")}
      className={cn(
        "focus-visible:ring-ring inline-flex items-center gap-1 rounded-full font-semibold tabular-nums transition-colors focus:outline-none focus-visible:ring-2 disabled:opacity-70",
        variant === "overlay"
          ? "bg-background/85 min-h-8 px-2.5 py-1 text-xs shadow-sm backdrop-blur"
          : "border-border-strong bg-surface-2 hover:border-border-hover min-h-11 border px-4 py-2 text-sm",
        state.mine
          ? "text-[var(--warning)]"
          : "text-text-soft hover:text-[var(--warning)]",
        className
      )}
    >
      <Flame
        aria-hidden="true"
        className={cn("h-4 w-4", state.mine && "fill-current")}
      />
      <span>{state.total.toLocaleString("en-US")}</span>
      {variant === "pill" && (
        <span>{state.mine ? "Interested" : "I'm interested"}</span>
      )}
    </button>
  );
}
