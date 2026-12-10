"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Swords, X } from "lucide-react";
import { createArenaPollAction } from "@/features/arena/actions";
import { ARENA_DURATIONS } from "@/features/arena/schemas";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  TitlePicker,
  type PickedTitle,
} from "@/components/platform/title-picker";

export function CreatePollButton() {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [open, setOpen] = React.useState(false);
  const [kind, setKind] = React.useState<"titles" | "text">("titles");
  const [question, setQuestion] = React.useState("");
  const [titles, setTitles] = React.useState<PickedTitle[]>([]);
  const [labels, setLabels] = React.useState<string[]>(["", ""]);
  const [days, setDays] = React.useState<number>(3);
  const [pending, setPending] = React.useState(false);
  const questionId = React.useId();

  const ready =
    question.trim().length >= 3 &&
    (kind === "titles"
      ? titles.length >= 2
      : labels.filter((l) => l.trim()).length >= 2);

  function reset() {
    setQuestion("");
    setTitles([]);
    setLabels(["", ""]);
    setDays(3);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setPending(true);
    const res = await createArenaPollAction(
      kind === "titles"
        ? {
            kind,
            question,
            durationDays: days,
            titleIds: titles.map((t) => t.id),
          }
        : {
            kind,
            question,
            durationDays: days,
            labels: labels.map((l) => l.trim()).filter(Boolean),
          }
    );
    setPending(false);
    if (!res.success) {
      toast({ title: res.error || "Couldn't start the poll", type: "danger" });
      return;
    }
    toast({ title: "Your poll is live", type: "success" });
    setOpen(false);
    reset();
    router.refresh();
  }

  return (
    <>
      <Button
        className="rounded-full"
        onClick={() => requireAuth(() => setOpen(true))}
      >
        <Swords aria-hidden="true" className="h-4 w-4" />
        Start a versus
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="border-border bg-surface max-h-[90vh] max-w-lg overflow-y-auto p-5">
          <DialogHeader className="text-left">
            <DialogTitle>Start a versus</DialogTitle>
            <DialogDescription>
              Pit titles against each other or ask a question. One vote per
              person, and people can change their vote until it ends.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-5">
            <SegmentedControl<"titles" | "text">
              value={kind}
              onChange={setKind}
              options={[
                { value: "titles", label: "Titles" },
                { value: "text", label: "Text options" },
              ]}
            />
            <div className="space-y-2">
              <label
                htmlFor={questionId}
                className="text-text text-sm font-semibold"
              >
                Question
              </label>
              <Input
                id={questionId}
                value={question}
                maxLength={140}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={
                  kind === "titles"
                    ? "Which opening hits harder?"
                    : "Sub or dub?"
                }
                className="text-base sm:text-sm"
              />
            </div>

            {kind === "titles" ? (
              <TitlePicker
                value={titles}
                onChange={setTitles}
                max={4}
                label="Contenders"
              />
            ) : (
              <fieldset className="space-y-2">
                <legend className="text-text text-sm font-semibold">
                  Options
                </legend>
                {labels.map((l, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      value={l}
                      maxLength={80}
                      aria-label={`Option ${i + 1}`}
                      onChange={(e) =>
                        setLabels(
                          labels.map((x, j) => (j === i ? e.target.value : x))
                        )
                      }
                      placeholder={`Option ${i + 1}`}
                      className="text-base sm:text-sm"
                    />
                    {labels.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove option ${i + 1}`}
                        onClick={() =>
                          setLabels(labels.filter((_, j) => j !== i))
                        }
                      >
                        <X aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                {labels.length < 4 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="rounded-full"
                    onClick={() => setLabels([...labels, ""])}
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" /> Add option
                  </Button>
                )}
              </fieldset>
            )}

            <fieldset className="space-y-2">
              <legend className="text-text text-sm font-semibold">
                Runs for
              </legend>
              <div className="flex gap-2">
                {ARENA_DURATIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={days === d}
                    onClick={() => setDays(d)}
                    className={
                      days === d
                        ? "border-primary bg-accent-soft text-accent-fg focus-visible:ring-ring min-h-[40px] rounded-full border px-4 text-sm font-semibold focus:outline-none focus-visible:ring-2"
                        : "border-border-strong text-text-secondary hover:text-text focus-visible:ring-ring min-h-[40px] rounded-full border px-4 text-sm font-semibold focus:outline-none focus-visible:ring-2"
                    }
                  >
                    {d === 1 ? "1 day" : `${d} days`}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                className="rounded-full"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-full"
                disabled={!ready || pending}
              >
                {pending ? "Starting..." : "Start poll"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
