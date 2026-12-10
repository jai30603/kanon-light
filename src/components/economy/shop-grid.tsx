"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Coins, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  buyShopItemAction,
  equipShopItemAction,
} from "@/features/economy/actions";
import type { ShopItem } from "@/features/economy/rules";
import { cn } from "@/lib/utils";

export interface ShopGridProps {
  items: readonly ShopItem[];
  owned: string[];
  coins: number;
  equippedFrame: string | null;
  equippedBanner: string | null;
  username: string;
  avatarColor: string;
}

/** Cosmetics shop: preview, buy with coins, equip or take off. */
export function ShopGrid({
  items,
  owned: initialOwned,
  coins: initialCoins,
  equippedFrame,
  equippedBanner,
  username,
  avatarColor,
}: ShopGridProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { requireAuth } = useRequireAuth();
  const [owned, setOwned] = React.useState(() => new Set(initialOwned));
  const [coins, setCoins] = React.useState(initialCoins);
  const [equipped, setEquipped] = React.useState({
    frame: equippedFrame,
    banner: equippedBanner,
  });
  const [busy, setBusy] = React.useState<string | null>(null);

  const buy = (item: ShopItem) =>
    requireAuth(async () => {
      setBusy(item.key);
      const res = await buyShopItemAction({ itemKey: item.key });
      setBusy(null);
      if (!res.success || !res.data) {
        toast({ title: res.error || "Couldn't buy that", type: "danger" });
        return;
      }
      setCoins(res.data.coinsLeft);
      setOwned((prev) => new Set(prev).add(item.key));
      toast({ title: `${item.name} is yours`, type: "success" });
      router.refresh();
    });

  const equip = (item: ShopItem, on: boolean) =>
    requireAuth(async () => {
      setBusy(item.key);
      const res = await equipShopItemAction({
        kind: item.kind,
        itemKey: on ? item.key : null,
      });
      setBusy(null);
      if (!res.success) {
        toast({ title: res.error || "Couldn't update", type: "danger" });
        return;
      }
      setEquipped((prev) => ({ ...prev, [item.kind]: on ? item.key : null }));
      toast({
        title: on ? `${item.name} equipped` : `${item.name} taken off`,
        type: "success",
      });
      router.refresh();
    });

  return (
    <div className="space-y-3">
      <p className="text-text-secondary flex items-center gap-1.5 text-sm">
        <Coins aria-hidden="true" className="text-accent-fg h-4 w-4" />
        You have{" "}
        <span className="text-text font-semibold tabular-nums">
          {coins}
        </span>{" "}
        coins
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const isOwned = owned.has(item.key);
          const isOn = equipped[item.kind] === item.key;
          const short = !isOwned && coins < item.price;
          return (
            <li
              key={item.key}
              className="glass flex flex-col gap-3 rounded-[var(--radius-card)] border p-4"
            >
              <div className="bg-surface-2 relative flex h-24 items-center justify-center overflow-hidden rounded-[var(--radius-row)]">
                {item.kind === "banner" && (
                  <div
                    aria-hidden="true"
                    className={cn("absolute inset-0", item.className)}
                  />
                )}
                <span
                  className={cn(
                    "relative rounded-full",
                    item.kind === "frame" && item.className
                  )}
                >
                  <UserAvatar
                    username={username}
                    avatarColor={avatarColor}
                    size="lg"
                  />
                </span>
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading text-text font-bold">
                    {item.name}
                  </h3>
                  <span className="text-muted text-xs tracking-wide uppercase">
                    {item.kind === "frame" ? "Avatar ring" : "Banner"}
                  </span>
                </div>
                <p className="text-text-secondary mt-1 text-sm">
                  {item.description}
                </p>
              </div>
              {isOwned ? (
                <Button
                  variant={isOn ? "secondary" : "default"}
                  size="sm"
                  className="rounded-full"
                  disabled={busy !== null}
                  aria-pressed={isOn}
                  onClick={() => equip(item, !isOn)}
                >
                  {busy === item.key ? (
                    <Loader2 className="h-4 w-4 motion-safe:animate-spin" />
                  ) : isOn ? (
                    <>
                      <Check aria-hidden="true" className="mr-1 h-4 w-4" />
                      Equipped · take off
                    </>
                  ) : (
                    "Equip"
                  )}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                  disabled={busy !== null || short}
                  onClick={() => buy(item)}
                >
                  {busy === item.key ? (
                    <Loader2 className="h-4 w-4 motion-safe:animate-spin" />
                  ) : (
                    <>
                      <Coins aria-hidden="true" className="mr-1 h-4 w-4" />
                      <span className="tabular-nums">{item.price}</span>
                      <span className="sr-only"> coins</span>
                      {short && (
                        <span className="text-muted ml-1">· not enough</span>
                      )}
                    </>
                  )}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
