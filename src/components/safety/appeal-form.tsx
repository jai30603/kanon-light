"use client";

import * as React from "react";
import { CheckCircle2, Loader2, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { submitAppealAction } from "@/features/safety/actions";

export interface AppealFormProps {
  /** Status of an appeal already filed for the open suspension, if any. */
  existingStatus: "pending" | "upheld" | "lifted" | null;
}

const MAX = 1000;
const MIN = 20;

/** Lets a suspended member ask for one review of their suspension. */
export function AppealForm({ existingStatus }: AppealFormProps) {
  const { toast } = useToast();
  const [body, setBody] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [status, setStatus] = React.useState(existingStatus);

  if (status) {
    return (
      <div className="border-border/60 bg-surface-2 w-full rounded-xl border p-4 text-left">
        <p className="text-text flex items-center gap-2 text-sm font-semibold">
          <CheckCircle2 aria-hidden="true" className="text-accent-fg h-4 w-4" />
          {status === "pending"
            ? "Appeal sent"
            : status === "upheld"
              ? "Appeal reviewed"
              : "Appeal accepted"}
        </p>
        <p className="text-text-secondary mt-1 text-xs leading-relaxed">
          {status === "pending"
            ? "A moderator will review it. You can only appeal a suspension once."
            : status === "upheld"
              ? "A moderator reviewed your appeal and kept the suspension."
              : "Your suspension has been lifted. Refresh to continue."}
        </p>
      </div>
    );
  }

  const trimmed = body.trim().length;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const res = await submitAppealAction({ body });
    setSending(false);
    if (!res.success) {
      toast({ title: res.error || "Couldn't send", type: "danger" });
      return;
    }
    setStatus("pending");
  };

  return (
    <form
      onSubmit={submit}
      className="border-border/60 bg-surface-2 w-full space-y-3 rounded-xl border p-4 text-left"
    >
      <label
        htmlFor="appeal-body"
        className="text-text flex items-center gap-2 text-sm font-semibold"
      >
        <Scale aria-hidden="true" className="text-accent-fg h-4 w-4" />
        Ask for a review
      </label>
      <p className="text-text-secondary text-xs leading-relaxed">
        Tell a moderator why you think this should be lifted. You can appeal
        each suspension once.
      </p>
      <Textarea
        id="appeal-body"
        value={body}
        onChange={(e) => setBody(e.target.value.slice(0, MAX))}
        rows={4}
        className="text-base md:text-sm"
        placeholder="What happened, and why should it be lifted?"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted text-xs tabular-nums">
          {body.length}/{MAX}
        </span>
        <Button
          type="submit"
          size="sm"
          className="rounded-full"
          disabled={sending || trimmed < MIN}
        >
          {sending ? (
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" />
          ) : (
            "Send appeal"
          )}
        </Button>
      </div>
    </form>
  );
}
