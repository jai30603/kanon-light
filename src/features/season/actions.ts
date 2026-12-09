"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireActiveUser } from "@/lib/auth/active-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isAdmin } from "@/features/admin/auth";
import { assertWritableTitle } from "@/features/catalog/queries";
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
import {
  deleteEpisodeCommentSchema,
  postEpisodeCommentSchema,
  toggleCheckinSchema,
} from "./schemas";

/**
 * Checks in (or un-checks) one episode. Checking in also moves the viewer's
 * library progress forward to that episode (never backwards) and starts
 * tracking the title as Watching if it wasn't in the library.
 */
export async function toggleEpisodeCheckinAction(input: {
  titleId: string;
  episode: number;
}): Promise<PlatformActionResponse<{ checked: boolean }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  if (!(await isPlatformFeatureOn("checkins"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const parsed = toggleCheckinSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Invalid episode.", code: "invalid" };
  const { titleId, episode } = parsed.data;

  const limit = await checkRateLimit({
    key: `user:${userId}:episode_checkin`,
    maxAttempts: 120,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  const writable = await assertWritableTitle(titleId);
  if (!writable.ok) return { success: false, error: writable.error };

  try {
    const [title] = await db
      .select({ type: schema.titles.type, episodes: schema.titles.episodes })
      .from(schema.titles)
      .where(eq(schema.titles.id, titleId))
      .limit(1);
    if (!title || title.type !== "anime") {
      return { success: false, error: "Episode check-ins are for anime." };
    }
    if (title.episodes && episode > title.episodes) {
      return { success: false, error: "That episode doesn't exist." };
    }

    const checked = await db.transaction(async (tx) => {
      const removed = await tx
        .delete(schema.episodeCheckins)
        .where(
          and(
            eq(schema.episodeCheckins.userId, userId),
            eq(schema.episodeCheckins.titleId, titleId),
            eq(schema.episodeCheckins.episode, episode)
          )
        )
        .returning({ id: schema.episodeCheckins.id });
      if (removed.length > 0) return false;

      await tx
        .insert(schema.episodeCheckins)
        .values({ userId, titleId, episode })
        .onConflictDoNothing();
      await tx
        .insert(schema.libraryEntries)
        .values({ userId, titleId, status: "watching", progress: episode })
        .onConflictDoUpdate({
          target: [schema.libraryEntries.userId, schema.libraryEntries.titleId],
          set: {
            progress: sql`greatest(coalesce(${schema.libraryEntries.progress}, 0), ${episode})`,
            updatedAt: new Date(),
          },
        });
      return true;
    });

    if (checked) {
      await awardBestEffort(userId, "episode_checkin", `${titleId}:${episode}`);
    }
    revalidatePath(`/title/${writable.title.slug}`);
    return { success: true, data: { checked } };
  } catch (err) {
    logger.error("toggleEpisodeCheckinAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Posts a comment (or a reply, one level deep) in an episode thread. */
export async function postEpisodeCommentAction(input: {
  titleId: string;
  episode: number;
  body: string;
  parentId?: string | null;
}): Promise<PlatformActionResponse<{ id: string }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  if (!(await isPlatformFeatureOn("checkins"))) {
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  }
  const parsed = postEpisodeCommentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid comment.",
      code: "invalid",
    };
  }
  const { titleId, episode, body, parentId } = parsed.data;

  const filtered = await checkUserText(body);
  if (filtered) return { success: false, error: filtered, code: "invalid" };

  const limit = await checkRateLimit({
    key: `user:${userId}:episode_comment`,
    maxAttempts: await postingLimit(userId, 30),
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  const writable = await assertWritableTitle(titleId);
  if (!writable.ok) return { success: false, error: writable.error };

  try {
    let rootId: string | null = null;
    if (parentId) {
      const [parent] = await db
        .select({
          id: schema.episodeComments.id,
          parentId: schema.episodeComments.parentId,
          titleId: schema.episodeComments.titleId,
          episode: schema.episodeComments.episode,
        })
        .from(schema.episodeComments)
        .where(eq(schema.episodeComments.id, parentId))
        .limit(1);
      if (!parent || parent.titleId !== titleId || parent.episode !== episode) {
        return { success: false, error: "That comment is gone." };
      }
      rootId = parent.parentId ?? parent.id;
    }

    const [row] = await db
      .insert(schema.episodeComments)
      .values({ titleId, episode, userId, parentId: rootId, body })
      .returning({ id: schema.episodeComments.id });

    revalidatePath(`/title/${writable.title.slug}/episode/${episode}`);
    return { success: true, data: { id: row.id } };
  } catch (err) {
    logger.error("postEpisodeCommentAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Deletes an episode comment (and its replies). Author or admin only. */
export async function deleteEpisodeCommentAction(input: {
  commentId: string;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser({
    allowlistedAction: "delete_comment",
  });
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;

  const parsed = deleteEpisodeCommentSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Invalid comment.", code: "invalid" };

  try {
    const [comment] = await db
      .select({
        id: schema.episodeComments.id,
        userId: schema.episodeComments.userId,
        titleId: schema.episodeComments.titleId,
        episode: schema.episodeComments.episode,
      })
      .from(schema.episodeComments)
      .where(eq(schema.episodeComments.id, parsed.data.commentId))
      .limit(1);
    if (!comment) return { success: false, error: "That comment is gone." };

    const asAdmin = comment.userId !== userId;
    if (asAdmin && !(await isAdmin(userId))) {
      return { success: false, error: "You can't delete this comment." };
    }

    await db
      .delete(schema.episodeComments)
      .where(eq(schema.episodeComments.id, comment.id));
    if (asAdmin) {
      await writeAuditLog({
        adminId: userId,
        action: "delete_episode_comment",
        targetType: "episode_comment",
        targetId: comment.id,
        details: {
          authorId: comment.userId,
          titleId: comment.titleId,
          episode: comment.episode,
        },
      });
    }
    revalidatePath("/title", "layout");
    return { success: true };
  } catch (err) {
    logger.error("deleteEpisodeCommentAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
