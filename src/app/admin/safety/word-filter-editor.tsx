"use client";

import * as React from "react";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { updateAppSettingAction } from "@/features/admin/settings";
import { MAX_FILTER_WORDS, parseWordList } from "@/features/safety/word-filter";

export interface WordFilterEditorProps {
  initialWords: string[];
  enabled: boolean;
}

/** One word or phrase per line. Saved to app_settings.word_filter. */
export function WordFilterEditor({
  initialWords,
  enabled,
}: WordFilterEditorProps) {
  const { toast } = useToast();
  const [text, setText] = React.useState(initialWords.join("\n"));
  const [saving, setSaving] = React.useState(false);
  const words = React.useMemo(() => parseWordList(text), [text]);

  const save = async () => {
    setSaving(true);
    const res = await updateAppSettingAction({
      key: "word_filter",
      value: { words },
    });
    setSaving(false);
    if (!res.success) {
      toast({ title: res.error || "Couldn't save", type: "danger" });
      return;
    }
    setText(words.join("\n"));
    toast({ title: `Saved ${words.length} words`, type: "success" });
  };

  return (
    <div className="space-y-3">
      {!enabled && (
        <p className="border-border bg-surface-2 text-text-secondary rounded-xl border px-3 py-2 text-xs font-medium">
          The word filter switch is off, so this list isn&apos;t used yet. Turn
          on &quot;Word filter&quot; under Platform features on the overview.
        </p>
      )}
      <label
        htmlFor="word-filter"
        className="text-text block text-sm font-semibold"
      >
        Blocked words and phrases
      </label>
      <p className="text-muted text-xs">
        One per line. Matching ignores case, accents, look-alike characters
        (b4d) and dotted spelling (b.a.d). Whole words only. Up to{" "}
        {MAX_FILTER_WORDS}.
      </p>
      <Textarea
        id="word-filter"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={10}
        className="font-mono text-base md:text-sm"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted text-xs tabular-nums">
          {words.length} unique entries
        </span>
        <Button
          size="sm"
          className="rounded-full"
          onClick={save}
          disabled={saving}
        >
          {saving ? (
            <Loader2 className="mr-1 h-4 w-4 motion-safe:animate-spin" />
          ) : (
            <Save aria-hidden="true" className="mr-1 h-4 w-4" />
          )}
          Save list
        </Button>
      </div>
    </div>
  );
}
