"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isAdmin } from "@/features/admin/auth";
import { assertWritableTitle } from "@/features/catalog/queries";
import { isPlatformFeatureOn } from "@/features/platform/config";
import { writeAuditLog } from "@/features/platform/audit";
import { queryRows } from "@/features/platform/run";
import { awardBestEffort } from "@/features/economy/award";
import { checkUserText, postingLimit } from "@/features/safety/guard";
import {
  FEATURE_OFF_ERROR,
  GENERIC_ERROR,
  RATE_LIMIT_ERROR,
  type PlatformActionResponse,
} from "@/features/platform/action-types";
import {
  arenaPollIdSchema,
  createArenaPollSchema,
  voteArenaSchema,
  type CreateArenaPollInput,
} from "./schemas";
import {
  buildLockOpenPollQuery,
  buildRecountPollQuery,
  buildUpsertVoteQuery,
} from "./sql";

const ARENA_PATH = "/kanongram/arena";

/** Starts a versus poll between 2–4 titles or 2–4 text options. */
export async function createArenaPollAction(
  input: CreateArenaPollInput
): Promise<PlatformActionResponse<{ id: string }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  if (!(await isPlatformFeatureOn("arena"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const parsed = createArenaPollSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid poll.",
      code: "invalid",
    };
  }
  const data = parsed.data;

  const filtered = await checkUserText(
    data.question,
    ...(data.kind === "text" ? data.labels : [])
  );
  if (filtered) return { success: false, error: filtered, code: "invalid" };

  const limit = await checkRateLimit({
    key: `user:${userId}:arena_poll`,
    maxAttempts: await postingLimit(userId, 6),
    windowMs: 24 * 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  if (data.kind === "titles") {
    for (const titleId of data.titleIds) {
      const writable = await assertWritableTitle(titleId);
      if (!writable.ok) return { success: false, error: writable.error };
    }
  }

  try {
    const id = await db.transaction(async (tx) => {
      const [poll] = await tx
        .insert(schema.arenaPolls)
        .values({
          creatorId: userId,
          kind: data.kind,
          question: data.question,
          endsAt: sql`now() + (${data.durationDays} * interval '1 day')`,
        })
        .returning({ id: schema.arenaPolls.id });
      const options =
        data.kind === "titles"
          ? data.titleIds.map((titleId, i) => ({
              pollId: poll.id,
              position: i + 1,
              titleId,
            }))
          : data.labels.map((label, i) => ({
              pollId: poll.id,
              position: i + 1,
              label,
            }));
      await tx.insert(schema.arenaOptions).values(options);
      return poll.id;
    });

    await awardBestEffort(userId, "arena_poll", id);
    revalidatePath(ARENA_PATH);
    return { success: true, data: { id } };
  } catch (err) {
    logger.error("createArenaPollAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Casts or changes the viewer's vote while the poll is open. */
export async function voteArenaPollAction(input: {
  pollId: string;
  optionId: string;
}): Promise<PlatformActionResponse<{ optionId: string }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  if (!(await isPlatformFeatureOn("arena"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const parsed = voteArenaSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Invalid vote.", code: "invalid" };
  const { pollId, optionId } = parsed.data;

  const limit = await checkRateLimit({
    key: `user:${userId}:arena_vote`,
    maxAttempts: 120,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  try {
    const result = await db.transaction(async (tx) => {
      const locked = await queryRows<{ id: string }>(
        buildLockOpenPollQuery(pollId),
        tx
      );
      if (locked.length === 0) return { error: "This poll has ended." };
      const voted = await queryRows<{ option_id: string }>(
        buildUpsertVoteQuery({ pollId, optionId, userId }),
        tx
      );
      if (voted.length === 0)
        return { error: "That option isn't in this poll." };
      await queryRows(buildRecountPollQuery(pollId), tx);
      return { optionId: voted[0].option_id };
    });
    if ("error" in result) return { success: false, error: result.error };

    await awardBestEffort(userId, "arena_vote", pollId);
    revalidatePath(ARENA_PATH);
    return { success: true, data: { optionId: result.optionId } };
  } catch (err) {
    logger.error("voteArenaPollAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Removes a poll. The creator, or an admin (audited). */
export async function removeArenaPollAction(input: {
  pollId: string;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser({
    allowlistedAction: "delete_post",
  });
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  const parsed = arenaPollIdSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Invalid poll.", code: "invalid" };

  try {
    const [poll] = await db
      .select({
        id: schema.arenaPolls.id,
        creatorId: schema.arenaPolls.creatorId,
        question: schema.arenaPolls.question,
      })
      .from(schema.arenaPolls)
      .where(eq(schema.arenaPolls.id, parsed.data.pollId))
      .limit(1);
    if (!poll) return { success: false, error: "That poll is gone." };

    const asAdmin = poll.creatorId !== userId;
    if (asAdmin && !(await isAdmin(userId))) {
      return { success: false, error: "You can't remove this poll." };
    }
    await db
      .update(schema.arenaPolls)
      .set({ status: "removed", isFeatured: false })
      .where(eq(schema.arenaPolls.id, poll.id));
    if (asAdmin) {
      await writeAuditLog({
        adminId: userId,
        action: "remove_arena_poll",
        targetType: "arena_poll",
        targetId: poll.id,
        details: { creatorId: poll.creatorId, question: poll.question },
      });
    }
    revalidatePath(ARENA_PATH);
    return { success: true };
  } catch (err) {
    logger.error("removeArenaPollAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Admin only: features or un-features a poll at the top of the Arena. */
export async function toggleArenaFeaturedAction(input: {
  pollId: string;
}): Promise<PlatformActionResponse<{ featured: boolean }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  if (!(await isAdmin(userId))) {
    return { success: false, error: "Admins only." };
  }
  const parsed = arenaPollIdSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Invalid poll.", code: "invalid" };

  try {
    const [row] = await db
      .update(schema.arenaPolls)
      .set({ isFeatured: sql`NOT ${schema.arenaPolls.isFeatured}` })
      .where(eq(schema.arenaPolls.id, parsed.data.pollId))
      .returning({ featured: schema.arenaPolls.isFeatured });
    if (!row) return { success: false, error: "That poll is gone." };
    await writeAuditLog({
      adminId: userId,
      action: row.featured ? "feature_arena_poll" : "unfeature_arena_poll",
      targetType: "arena_poll",
      targetId: parsed.data.pollId,
    });
    revalidatePath(ARENA_PATH);
    return { success: true, data: { featured: row.featured } };
  } catch (err) {
    logger.error("toggleArenaFeaturedAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
