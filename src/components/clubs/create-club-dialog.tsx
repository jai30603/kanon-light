"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Users2, X } from "lucide-react";
import { createClubAction } from "@/features/clubs/actions";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  TitlePicker,
  type PickedTitle,
} from "@/components/platform/title-picker";

const DEFAULT_RULES = [
  "Tag spoilers.",
  "No harassment or hate.",
  "Text only. Keep it on topic.",
];

export function CreateClubButton() {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [rules, setRules] = React.useState<string[]>(DEFAULT_RULES);
  const [topic, setTopic] = React.useState<PickedTitle[]>([]);
  const [pending, setPending] = React.useState(false);
  const nameId = React.useId();
  const descId = React.useId();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 3) return;
    setPending(true);
    const res = await createClubAction({
      name,
      description,
      rules: rules.map((r) => r.trim()).filter(Boolean),
      topicTitleId: topic[0]?.id ?? null,
    });
    setPending(false);
    if (!res.success || !res.data) {
      toast({ title: res.error || "Couldn't create the club", type: "danger" });
      return;
    }
    setOpen(false);
    router.push(`/kanongram/clubs/${res.data.slug}`);
  }

  return (
    <>
      <Button
        className="rounded-full"
        onClick={() => requireAuth(() => setOpen(true))}
      >
        <Users2 aria-hidden="true" className="h-4 w-4" />
        Start a club
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="border-border bg-surface max-h-[90vh] max-w-lg overflow-y-auto p-5">
          <DialogHeader className="text-left">
            <DialogTitle>Start a club</DialogTitle>
            <DialogDescription>
              A public space for one show, a genre or a whole vibe. You&apos;ll
              be its owner and can pick moderators later.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor={nameId}
                className="text-text text-sm font-semibold"
              >
                Name
              </label>
              <Input
                id={nameId}
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                placeholder="Frieren Fan Club"
                className="text-base sm:text-sm"
              />
            </div>
            <div className="space-y-2">
              <label
                htmlFor={descId}
                className="text-text text-sm font-semibold"
              >
                What&apos;s it about?
              </label>
              <Textarea
                id={descId}
                value={description}
                maxLength={300}
                rows={3}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Weekly episode talk, theories and fan favourites."
                className="text-base sm:text-sm"
              />
            </div>
            <TitlePicker
              value={topic}
              onChange={setTopic}
              max={1}
              label="Main title (optional)"
            />
            <fieldset className="space-y-2">
              <legend className="text-text text-sm font-semibold">Rules</legend>
              {rules.map((r, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    value={r}
                    maxLength={140}
                    aria-label={`Rule ${i + 1}`}
                    onChange={(e) =>
                      setRules(
                        rules.map((x, j) => (j === i ? e.target.value : x))
                      )
                    }
                    className="text-base sm:text-sm"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove rule ${i + 1}`}
                    onClick={() => setRules(rules.filter((_, j) => j !== i))}
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {rules.length < 10 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                  onClick={() => setRules([...rules, ""])}
                >
                  <Plus aria-hidden="true" className="h-4 w-4" /> Add rule
                </Button>
              )}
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
                disabled={name.trim().length < 3 || pending}
              >
                {pending ? "Creating..." : "Create club"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
