"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isPlatformFeatureOn } from "@/features/platform/config";
import { queryRows } from "@/features/platform/run";
import {
  FEATURE_OFF_ERROR,
  GENERIC_ERROR,
  RATE_LIMIT_ERROR,
  type PlatformActionResponse,
} from "@/features/platform/action-types";
import { getShopItem } from "./rules";
import { buyItemSchema, equipItemSchema } from "./schemas";
import {
  buildEquipQuery,
  buildInventoryQuery,
  buildPurchaseQuery,
} from "./sql";

/** Buys a cosmetic with coins. All or nothing; never charges twice. */
export async function buyShopItemAction(input: {
  itemKey: string;
}): Promise<PlatformActionResponse<{ coinsLeft: number }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  if (!(await isPlatformFeatureOn("economy"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const parsed = buyItemSchema.safeParse(input);
  const item = parsed.success ? getShopItem(parsed.data.itemKey) : null;
  if (!item) return { success: false, error: "Unknown item.", code: "invalid" };

  const limit = await checkRateLimit({
    key: `user:${userId}:economy:buy`,
    maxAttempts: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  try {
    const owned = await queryRows<{ item_key: string }>(
      buildInventoryQuery(userId)
    );
    if (owned.some((r) => r.item_key === item.key)) {
      return { success: false, error: "You already own this." };
    }
    const [row] = await queryRows<{ coins_left: number }>(
      buildPurchaseQuery(userId, item.key, item.price)
    );
    if (!row) return { success: false, error: "Not enough coins yet." };
    revalidatePath("/wallet");
    return { success: true, data: { coinsLeft: Number(row.coins_left) } };
  } catch (err) {
    logger.error("buyShopItemAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Equips an owned frame or banner, or clears the slot (itemKey null). */
export async function equipShopItemAction(input: {
  kind: "frame" | "banner";
  itemKey: string | null;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  const username = guard.user.profile?.username;

  if (!(await isPlatformFeatureOn("economy"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const parsed = equipItemSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Unknown item.", code: "invalid" };
  const { kind, itemKey } = parsed.data;
  if (itemKey !== null && getShopItem(itemKey)?.kind !== kind) {
    return { success: false, error: "Unknown item.", code: "invalid" };
  }

  const limit = await checkRateLimit({
    key: `user:${userId}:economy:equip`,
    maxAttempts: 60,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  try {
    const rows = await queryRows<{ user_id: string }>(
      buildEquipQuery(userId, kind, itemKey)
    );
    if (rows.length === 0)
      return { success: false, error: "You don't own this yet." };
    revalidatePath("/wallet");
    if (username) revalidatePath(`/u/${username}`);
    return { success: true };
  } catch (err) {
    logger.error("equipShopItemAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
