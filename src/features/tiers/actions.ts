"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isAdmin } from "@/features/admin/auth";
import { isDevUnpublishedMode } from "@/features/catalog/queries";
import { isPlatformFeatureOn } from "@/features/platform/config";
import { writeAuditLog } from "@/features/platform/audit";
import { awardBestEffort } from "@/features/economy/award";
import { checkUserText, postingLimit } from "@/features/safety/guard";
import {
  FEATURE_OFF_ERROR,
  GENERIC_ERROR,
  RATE_LIMIT_ERROR,
  type PlatformActionResponse,
} from "@/features/platform/action-types";
import { normaliseTierItems } from "./rules";
import {
  saveTierListSchema,
  tierListIdSchema,
  type SaveTierListInput,
} from "./schemas";

/** Creates a tier list, or replaces one the viewer owns. */
export async function saveTierListAction(
  input: SaveTierListInput
): Promise<PlatformActionResponse<{ id: string }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  if (!(await isPlatformFeatureOn("tierLists"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const parsed = saveTierListSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid tier list.",
      code: "invalid",
    };
  }
  const { id, name, description, isPublic, tiers } = parsed.data;
  const items = normaliseTierItems(tiers, parsed.data.items);

  const filtered = await checkUserText(
    name,
    description,
    ...tiers.map((t) => t.label)
  );
  if (filtered) return { success: false, error: filtered, code: "invalid" };

  const limit = await checkRateLimit({
    key: `user:${userId}:tier_list_save`,
    maxAttempts: await postingLimit(userId, 30),
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  try {
    // Writable-title rule, in one query for the whole list.
    if (items.length > 0) {
      const ids = items.map((i) => i.titleId);
      const ok = await db
        .select({ id: schema.titles.id })
        .from(schema.titles)
        .where(
          isDevUnpublishedMode()
            ? inArray(schema.titles.id, ids)
            : and(
                inArray(schema.titles.id, ids),
                eq(schema.titles.isPublishable, true)
              )
        );
      if (ok.length !== new Set(ids).size) {
        return { success: false, error: "Title not found." };
      }
    }

    const result = await db.transaction(async (tx) => {
      let listId = id ?? null;
      if (listId) {
        const updated = await tx
          .update(schema.tierLists)
          .set({ name, description, isPublic, tiers, updatedAt: sql`now()` })
          .where(
            and(
              eq(schema.tierLists.id, listId),
              eq(schema.tierLists.userId, userId)
            )
          )
          .returning({ id: schema.tierLists.id });
        if (updated.length === 0) return null;
        await tx
          .delete(schema.tierListItems)
          .where(eq(schema.tierListItems.tierListId, listId));
      } else {
        const [created] = await tx
          .insert(schema.tierLists)
          .values({ userId, name, description, isPublic, tiers })
          .returning({ id: schema.tierLists.id });
        listId = created.id;
      }
      if (items.length > 0) {
        await tx.insert(schema.tierListItems).values(
          items.map((i) => ({
            tierListId: listId!,
            titleId: i.titleId,
            tierKey: i.tierKey,
            position: i.position,
          }))
        );
      }
      return { id: listId, created: !id };
    });
    if (!result) return { success: false, error: "That tier list is gone." };

    if (isPublic && items.length >= 5) {
      await awardBestEffort(userId, "tier_list", result.id);
    }
    revalidatePath("/tiers");
    revalidatePath(`/tiers/${result.id}`);
    return { success: true, data: { id: result.id } };
  } catch (err) {
    logger.error("saveTierListAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Deletes a tier list: its owner, or an admin (audited). */
export async function deleteTierListAction(input: {
  id: string;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser({ allowlistedAction: "delete_post" });
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  const parsed = tierListIdSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Invalid tier list.", code: "invalid" };

  try {
    const [list] = await db
      .select({
        id: schema.tierLists.id,
        userId: schema.tierLists.userId,
        name: schema.tierLists.name,
      })
      .from(schema.tierLists)
      .where(eq(schema.tierLists.id, parsed.data.id))
      .limit(1);
    if (!list) return { success: false, error: "That tier list is gone." };
    const asAdmin = list.userId !== userId;
    if (asAdmin && !(await isAdmin(userId))) {
      return { success: false, error: "You can't delete this tier list." };
    }
    await db.delete(schema.tierLists).where(eq(schema.tierLists.id, list.id));
    if (asAdmin) {
      await writeAuditLog({
        adminId: userId,
        action: "delete_tier_list",
        targetType: "tier_list",
        targetId: list.id,
        details: { ownerId: list.userId, name: list.name },
      });
    }
    revalidatePath("/tiers");
    return { success: true };
  } catch (err) {
    logger.error("deleteTierListAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
