import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  Coins,
  History,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getPlatformFeatures } from "@/features/platform/config";
import { getProfileExtras } from "@/features/platform/extras";
import { awardDailyVisit } from "@/features/economy/hooks";
import {
  getInventory,
  getLedgerHistory,
  getWallet,
} from "@/features/economy/queries";
import {
  EARN_RULES,
  SHOP_ITEMS,
  type EarnReason,
} from "@/features/economy/rules";
import { PageHeader } from "@/components/platform/page-header";
import { FeatureOff } from "@/components/platform/feature-off";
import { SectionHeading } from "@/components/platform/section-heading";
import { EmptyState } from "@/components/ui/empty-state";
import { ShopGrid } from "@/components/economy/shop-grid";
import { formatRelativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wallet & shop — Kanon Light",
  robots: { index: false, follow: false },
};

const CURRENCY_LABEL = { exp: "EXP", coins: "coins", aura: "aura" } as const;

function reasonLabel(reason: string): string {
  if (reason === "shop_purchase") return "Shop purchase";
  return EARN_RULES[reason as EarnReason]?.label ?? reason;
}

function rewardText(reason: EarnReason): string {
  const r = EARN_RULES[reason];
  const parts: string[] = [];
  if (r.exp) parts.push(`+${r.exp} EXP`);
  if (r.coins) parts.push(`+${r.coins} coins`);
  if (r.aura) parts.push(`+${r.aura} aura`);
  return parts.join(" · ");
}

export default async function WalletPage() {
  const session = await getCurrentUser();
  if (!session?.profile) redirect("/login?next=/wallet");

  const features = await getPlatformFeatures();
  if (!features.economy) return <FeatureOff name="Wallet & shop" />;

  const userId = session.user.id;
  await awardDailyVisit(userId);

  const [wallet, history, owned, extras] = await Promise.all([
    getWallet(userId),
    getLedgerHistory(userId, 30),
    getInventory(userId),
    getProfileExtras(userId),
  ]);

  if (!wallet) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <PageHeader
          icon={Coins}
          eyebrow="Wallet & shop"
          title="Your wallet"
          description="Your wallet couldn't load right now. Try again in a moment."
        />
      </div>
    );
  }

  const pct = Math.round(Math.min(1, Math.max(0, wallet.level.fraction)) * 100);
  const reasons = Object.keys(EARN_RULES) as EarnReason[];

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6">
      <PageHeader
        icon={Coins}
        eyebrow="Wallet & shop"
        title="Your wallet"
        description="EXP shows how much you take part, aura shows how much people value what you share, and coins buy looks for your profile."
      />

      <section aria-label="Balances" className="grid gap-3 sm:grid-cols-3">
        <div className="glass rounded-[var(--radius-card)] border p-5">
          <p className="eyebrow flex items-center gap-1.5">
            <TrendingUp aria-hidden="true" className="h-3.5 w-3.5" />
            Level
          </p>
          <p className="font-heading text-text mt-2 text-3xl font-bold tabular-nums">
            {wallet.level.level}
          </p>
          <div
            role="progressbar"
            aria-label="Progress to the next level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            className="bg-surface-2 mt-3 h-2 overflow-hidden rounded-full"
          >
            <div
              className="bg-gradient-brand h-full rounded-full"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-muted mt-2 text-xs tabular-nums">
            {wallet.exp} / {wallet.level.next} EXP to level{" "}
            {wallet.level.level + 1}
          </p>
        </div>
        <div className="glass rounded-[var(--radius-card)] border p-5">
          <p className="eyebrow flex items-center gap-1.5">
            <Coins aria-hidden="true" className="h-3.5 w-3.5" />
            Coins
          </p>
          <p className="font-heading text-text mt-2 text-3xl font-bold tabular-nums">
            {wallet.coins}
          </p>
          <p className="text-muted mt-2 text-xs">
            Only for looks. They can&apos;t be bought.
          </p>
        </div>
        <div className="glass rounded-[var(--radius-card)] border p-5">
          <p className="eyebrow flex items-center gap-1.5">
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            Aura
          </p>
          <p className="font-heading text-text mt-2 text-3xl font-bold tabular-nums">
            {wallet.aura}
          </p>
          <p className="text-muted mt-2 text-xs">
            +1 when someone likes what you share, once a day per person.
          </p>
        </div>
      </section>

      <section aria-labelledby="earn-heading" className="space-y-3">
        <SectionHeading id="earn-heading" title="How to earn" />
        <div className="glass overflow-hidden rounded-[var(--radius-card)] border">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-text-secondary text-left text-xs">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Activity
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Reward
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 text-right font-semibold"
                >
                  Today
                </th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {reasons.map((reason) => {
                const rule = EARN_RULES[reason];
                const done = wallet.today[reason] ?? 0;
                return (
                  <tr key={reason}>
                    <td className="text-text px-4 py-2.5">{rule.label}</td>
                    <td className="text-text-secondary px-4 py-2.5 tabular-nums">
                      {rewardText(reason)}
                    </td>
                    <td className="text-muted px-4 py-2.5 text-right tabular-nums">
                      {rule.dailyCap === null
                        ? done
                        : `${done} / ${rule.dailyCap}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-muted flex items-start gap-1.5 text-xs">
          <ShieldCheck
            aria-hidden="true"
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
          />
          Each thing pays once, daily limits stop farming, and nothing here
          changes ratings, rankings or who sees your posts.
        </p>
      </section>

      <section aria-labelledby="shop-heading" className="space-y-3">
        <SectionHeading id="shop-heading" title="Shop" />
        <ShopGrid
          items={SHOP_ITEMS}
          owned={owned}
          coins={wallet.coins}
          equippedFrame={extras.equippedFrame}
          equippedBanner={extras.equippedBanner}
          username={session.profile.username}
          avatarColor={session.profile.avatarColor}
        />
      </section>

      <section aria-labelledby="history-heading" className="space-y-3">
        <SectionHeading id="history-heading" title="History" />
        {history.length === 0 ? (
          <EmptyState
            icon={History}
            title="Nothing yet"
            description="Rate a title or write a review to earn your first EXP and coins."
          />
        ) : (
          <ul className="glass divide-border divide-y overflow-hidden rounded-[var(--radius-card)] border">
            {history.map((h, i) => (
              <li
                key={`${h.createdAt}-${h.currency}-${i}`}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
              >
                <span className="text-text min-w-0 truncate">
                  {reasonLabel(h.reason)}
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span
                    className={
                      h.amount > 0
                        ? "text-accent-fg font-semibold tabular-nums"
                        : "text-text-secondary font-semibold tabular-nums"
                    }
                  >
                    {h.amount > 0 ? "+" : ""}
                    {h.amount} {CURRENCY_LABEL[h.currency]}
                  </span>
                  <span className="text-muted text-xs">
                    {formatRelativeTime(h.createdAt)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
