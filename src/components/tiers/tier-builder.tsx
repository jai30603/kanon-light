"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { TierDef } from "@/db/schema/platform";
import {
  deleteTierListAction,
  saveTierListAction,
} from "@/features/tiers/actions";
import {
  DEFAULT_TIERS,
  MAX_TIER_ITEMS,
  MAX_TIERS,
  MIN_TIERS,
  tierFill,
  tierKeyFor,
} from "@/features/tiers/rules";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { GeneratedCover } from "@/components/ui/generated-cover";
import {
  TitlePicker,
  type PickedTitle,
} from "@/components/platform/title-picker";
import { cn } from "@/lib/utils";

const POOL = "__pool";

interface BuilderItem {
  title: PickedTitle;
  tierKey: string;
}

export interface TierBuilderProps {
  initial?: {
    id: string;
    name: string;
    description: string;
    isPublic: boolean;
    tiers: TierDef[];
    items: BuilderItem[];
  };
}

/** Moves item `id` one step within its tier. Pure. */
export function moveWithinTier(
  items: BuilderItem[],
  id: string,
  dir: -1 | 1
): BuilderItem[] {
  const idx = items.findIndex((i) => i.title.id === id);
  if (idx < 0) return items;
  const key = items[idx].tierKey;
  let j = idx + dir;
  while (j >= 0 && j < items.length && items[j].tierKey !== key) j += dir;
  if (j < 0 || j >= items.length) return items;
  const next = items.slice();
  [next[idx], next[j]] = [next[j], next[idx]];
  return next;
}

export function TierBuilder({ initial }: TierBuilderProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [name, setName] = React.useState(initial?.name ?? "");
  const [description, setDescription] = React.useState(
    initial?.description ?? ""
  );
  const [isPublic, setIsPublic] = React.useState(initial?.isPublic ?? true);
  const [tiers, setTiers] = React.useState<TierDef[]>(
    initial?.tiers ?? DEFAULT_TIERS
  );
  const [items, setItems] = React.useState<BuilderItem[]>(initial?.items ?? []);
  const [pending, setPending] = React.useState(false);
  const nameId = React.useId();
  const descId = React.useId();

  const pool = items.filter((i) => i.tierKey === POOL);

  function addTitles(next: PickedTitle[]) {
    const fresh = next.filter((t) => !items.some((i) => i.title.id === t.id));
    if (fresh.length === 0) return;
    setItems([...items, ...fresh.map((t) => ({ title: t, tierKey: POOL }))]);
  }

  function setTier(id: string, tierKey: string) {
    // Moving to a new tier puts the title at the end of that tier.
    const item = items.find((i) => i.title.id === id);
    if (!item) return;
    setItems([...items.filter((i) => i.title.id !== id), { ...item, tierKey }]);
  }

  function renameTier(key: string, label: string) {
    setTiers(tiers.map((t) => (t.key === key ? { ...t, label } : t)));
  }

  function addTier() {
    const label = `Tier ${tiers.length + 1}`;
    setTiers([
      ...tiers,
      { key: tierKeyFor(label, new Set(tiers.map((t) => t.key))), label },
    ]);
  }

  function removeTier(key: string) {
    setTiers(tiers.filter((t) => t.key !== key));
    setItems(
      items.map((i) => (i.tierKey === key ? { ...i, tierKey: POOL } : i))
    );
  }

  function moveTier(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= tiers.length) return;
    const next = tiers.slice();
    [next[index], next[j]] = [next[j], next[index]];
    setTiers(next);
  }

  const unrankedCount = items.filter((i) => i.tierKey === POOL).length;

  function save(e: React.FormEvent) {
    e.preventDefault();
    requireAuth(async () => {
      setPending(true);
      const res = await saveTierListAction({
        id: initial?.id ?? null,
        name,
        description,
        isPublic,
        tiers,
        items: items
          .filter((i) => i.tierKey !== POOL)
          .map((i) => ({ titleId: i.title.id, tierKey: i.tierKey })),
      });
      setPending(false);
      if (!res.success || !res.data) {
        toast({ title: res.error || "Couldn't save", type: "danger" });
        return;
      }
      toast({ title: "Tier list saved", type: "success" });
      router.push(`/tiers/${res.data.id}`);
      router.refresh();
    });
  }

  async function remove() {
    if (!initial || !window.confirm("Delete this tier list?")) return;
    const res = await deleteTierListAction({ id: initial.id });
    if (!res.success) {
      toast({ title: res.error || "Couldn't delete", type: "danger" });
      return;
    }
    router.push("/tiers");
    router.refresh();
  }

  const itemCard = (it: BuilderItem) => (
    <li
      key={it.title.id}
      className="border-border bg-surface-2 flex w-[7.5rem] flex-col gap-1.5 rounded-xl border p-1.5"
    >
      <GeneratedCover
        id={it.title.id}
        title={it.title.title}
        type={it.title.type}
        coverUrl={it.title.coverImageUrl}
        size="responsive"
      />
      <p className="text-text line-clamp-2 text-[11px] leading-tight font-semibold">
        {it.title.title}
      </p>
      <label className="sr-only" htmlFor={`tier-${it.title.id}`}>
        Tier for {it.title.title}
      </label>
      <select
        id={`tier-${it.title.id}`}
        value={it.tierKey}
        onChange={(e) => setTier(it.title.id, e.target.value)}
        className="border-border bg-surface text-text focus-visible:ring-ring h-9 w-full rounded-lg border px-1 text-base focus:outline-none focus-visible:ring-2 sm:h-8 sm:text-xs"
      >
        <option value={POOL}>Unranked</option>
        {tiers.map((t) => (
          <option key={t.key} value={t.key}>
            {t.label || "(untitled)"}
          </option>
        ))}
      </select>
      <div className="flex justify-between">
        <button
          type="button"
          aria-label={`Move ${it.title.title} left`}
          onClick={() => setItems(moveWithinTier(items, it.title.id, -1))}
          className="text-muted hover:text-text focus-visible:ring-ring flex h-8 w-8 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label={`Remove ${it.title.title}`}
          onClick={() =>
            setItems(items.filter((i) => i.title.id !== it.title.id))
          }
          className="text-muted hover:text-danger focus-visible:ring-ring flex h-8 w-8 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2"
        >
          <X aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label={`Move ${it.title.title} right`}
          onClick={() => setItems(moveWithinTier(items, it.title.id, 1))}
          className="text-muted hover:text-text focus-visible:ring-ring flex h-8 w-8 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2"
        >
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </div>
    </li>
  );

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="glass grid gap-4 rounded-[var(--radius-card)] border p-5 md:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor={nameId} className="text-text text-sm font-semibold">
            Name
          </label>
          <Input
            id={nameId}
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder="Best openings of the decade"
            className="text-base sm:text-sm"
          />
          <label className="text-text-secondary flex cursor-pointer items-center gap-2 pt-2 text-sm">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="accent-primary h-4 w-4"
            />
            Public (anyone can see it)
          </label>
        </div>
        <div className="space-y-2">
          <label htmlFor={descId} className="text-text text-sm font-semibold">
            Description (optional)
          </label>
          <Textarea
            id={descId}
            value={description}
            maxLength={300}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
            className="text-base sm:text-sm"
          />
        </div>
      </div>

      <div className="border-border overflow-hidden rounded-[var(--radius-card)] border">
        {tiers.map((tier, i) => {
          const row = items.filter((it) => it.tierKey === tier.key);
          return (
            <section
              key={tier.key}
              aria-label={`${tier.label || "Untitled"} tier`}
              className="bg-surface border-border flex flex-col border-b last:border-b-0 sm:flex-row"
            >
              <div
                className={cn(
                  "flex shrink-0 items-center gap-1 p-2 sm:w-40 sm:flex-col sm:justify-center",
                  tierFill(i)
                )}
              >
                <label className="sr-only" htmlFor={`label-${tier.key}`}>
                  Tier label
                </label>
                <input
                  id={`label-${tier.key}`}
                  value={tier.label}
                  maxLength={24}
                  onChange={(e) => renameTier(tier.key, e.target.value)}
                  className="font-heading focus-visible:ring-ring w-full min-w-0 rounded-md bg-transparent text-center text-base font-black focus:outline-none focus-visible:ring-2 sm:text-xl"
                />
                <div className="flex shrink-0">
                  <button
                    type="button"
                    aria-label={`Move ${tier.label} tier up`}
                    onClick={() => moveTier(i, -1)}
                    className="focus-visible:ring-ring flex h-8 w-8 items-center justify-center rounded-full opacity-80 hover:opacity-100 focus:outline-none focus-visible:ring-2"
                  >
                    <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${tier.label} tier down`}
                    onClick={() => moveTier(i, 1)}
                    className="focus-visible:ring-ring flex h-8 w-8 items-center justify-center rounded-full opacity-80 hover:opacity-100 focus:outline-none focus-visible:ring-2"
                  >
                    <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                  {tiers.length > MIN_TIERS && (
                    <button
                      type="button"
                      aria-label={`Delete ${tier.label} tier`}
                      onClick={() => removeTier(tier.key)}
                      className="focus-visible:ring-ring flex h-8 w-8 items-center justify-center rounded-full opacity-80 hover:opacity-100 focus:outline-none focus-visible:ring-2"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <ul className="flex min-h-[96px] flex-1 flex-wrap gap-2 p-2">
                {row.length === 0 && (
                  <li className="text-muted self-center px-2 text-xs">
                    Pick a tier on a title below to place it here.
                  </li>
                )}
                {row.map(itemCard)}
              </ul>
            </section>
          );
        })}
      </div>
      {tiers.length < MAX_TIERS && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="rounded-full"
          onClick={addTier}
        >
          <Plus aria-hidden="true" className="h-4 w-4" /> Add tier
        </Button>
      )}

      <section
        aria-label="Unranked titles"
        className="glass space-y-4 rounded-[var(--radius-card)] border p-5"
      >
        <TitlePicker
          value={[]}
          onChange={addTitles}
          max={Math.max(0, MAX_TIER_ITEMS - items.length)}
          label="Add titles"
        />
        {pool.length > 0 ? (
          <ul className="flex flex-wrap gap-2">{pool.map(itemCard)}</ul>
        ) : (
          <p className="text-muted text-sm">
            Titles you add show up here until you place them in a tier.
          </p>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {unrankedCount > 0 && (
          <p
            role="status"
            className="text-text-secondary w-full text-right text-sm"
          >
            {unrankedCount === 1
              ? "1 unranked title won't be saved. Pick a tier for it first."
              : `${unrankedCount} unranked titles won't be saved. Pick a tier for each first.`}
          </p>
        )}
        {initial && (
          <Button
            type="button"
            variant="ghost"
            className="text-danger mr-auto rounded-full"
            onClick={remove}
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" /> Delete
          </Button>
        )}
        <Button
          type="submit"
          className="rounded-full"
          disabled={!name.trim() || pending}
        >
          {pending ? "Saving..." : "Save tier list"}
        </Button>
      </div>
    </form>
  );
}
