import "server-only";
import { queryRows } from "@/features/platform/run";
import { logger } from "@/lib/logger";
import {
  getShopItem,
  levelProgress,
  type Currency,
  type ShopItem,
} from "./rules";
import {
  buildInventoryQuery,
  buildLedgerHistoryQuery,
  buildProfileEconomyQuery,
  buildWalletQuery,
} from "./sql";

export interface WalletSummary {
  exp: number;
  coins: number;
  aura: number;
  level: ReturnType<typeof levelProgress>;
  /** Awards paid today per reason, for the "today" progress column. */
  today: Record<string, number>;
}

export interface LedgerEntry {
  currency: Currency;
  amount: number;
  reason: string;
  createdAt: string;
}

export interface ProfileEconomy {
  level: number;
  aura: number;
  frame: ShopItem | null;
  banner: ShopItem | null;
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export async function getWallet(userId: string): Promise<WalletSummary | null> {
  try {
    const [row] = await queryRows<{
      exp: number;
      coins: number;
      aura: number;
      today: Record<string, number> | string | null;
    }>(buildWalletQuery(userId));
    if (!row) return null;
    const today =
      typeof row.today === "string"
        ? (JSON.parse(row.today) as Record<string, number>)
        : (row.today ?? {});
    const exp = num(row.exp);
    return {
      exp,
      coins: num(row.coins),
      aura: num(row.aura),
      level: levelProgress(exp),
      today,
    };
  } catch (err) {
    logger.warn("getWallet failed", { err });
    return null;
  }
}

export async function getLedgerHistory(
  userId: string,
  limit = 30
): Promise<LedgerEntry[]> {
  try {
    const rows = await queryRows<{
      currency: Currency;
      amount: number;
      reason: string;
      created_at: string | Date;
    }>(buildLedgerHistoryQuery(userId, limit));
    return rows.map((r) => ({
      currency: r.currency,
      amount: num(r.amount),
      reason: r.reason,
      createdAt: new Date(r.created_at).toISOString(),
    }));
  } catch (err) {
    logger.warn("getLedgerHistory failed", { err });
    return [];
  }
}

export async function getInventory(userId: string): Promise<string[]> {
  try {
    const rows = await queryRows<{ item_key: string }>(
      buildInventoryQuery(userId)
    );
    return rows.map((r) => r.item_key);
  } catch (err) {
    logger.warn("getInventory failed", { err });
    return [];
  }
}

/** Level, aura and equipped cosmetics for a profile. Null on any error. */
export async function getProfileEconomy(
  userId: string
): Promise<ProfileEconomy | null> {
  try {
    const [row] = await queryRows<{
      exp: number;
      aura: number;
      equipped_frame: string | null;
      equipped_banner: string | null;
    }>(buildProfileEconomyQuery(userId));
    if (!row) return null;
    const frame = getShopItem(row.equipped_frame);
    const banner = getShopItem(row.equipped_banner);
    return {
      level: levelProgress(num(row.exp)).level,
      aura: num(row.aura),
      frame: frame?.kind === "frame" ? frame : null,
      banner: banner?.kind === "banner" ? banner : null,
    };
  } catch (err) {
    logger.warn("getProfileEconomy failed", { err });
    return null;
  }
}
