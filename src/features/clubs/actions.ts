"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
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
  MAX_OWNED_CLUBS,
  MAX_PINNED_POSTS,
  canDeleteClubContent,
  canModerate,
  nextFreeSlug,
  slugifyClubName,
} from "./rules";
import {
  clubIdSchema,
  clubPostIdSchema,
  clubReplyIdSchema,
  createClubPostSchema,
  createClubReplySchema,
  createClubSchema,
  setClubRoleSchema,
  type CreateClubInput,
  type CreateClubPostInput,
} from "./schemas";
import {
  buildClubReplyNotificationQuery,
  buildRecountClubQuery,
  buildRecountRepliesQuery,
} from "./sql";

const CLUBS_PATH = "/kanongram/clubs";

function invalid(error: string): PlatformActionResponse<never> {
  return { success: false, error, code: "invalid" };
}

async function featureOn(): Promise<boolean> {
  return isPlatformFeatureOn("clubs");
}

async function loadClub(clubId: string) {
  const [club] = await db
    .select({
      id: schema.clubs.id,
      slug: schema.clubs.slug,
      ownerId: schema.clubs.ownerId,
      adminHidden: schema.clubs.adminHidden,
    })
    .from(schema.clubs)
    .where(eq(schema.clubs.id, clubId))
    .limit(1);
  return club ?? null;
}

async function roleIn(clubId: string, userId: string): Promise<string | null> {
  const [m] = await db
    .select({ role: schema.clubMembers.role })
    .from(schema.clubMembers)
    .where(
      and(
        eq(schema.clubMembers.clubId, clubId),
        eq(schema.clubMembers.userId, userId)
      )
    )
    .limit(1);
  return m?.role ?? null;
}

async function blockedEitherWay(a: string, b: string): Promise<boolean> {
  if (a === b) return false;
  const rows = await db
    .select({ id: schema.blocks.blockerId })
    .from(schema.blocks)
    .where(
      sql`(${schema.blocks.blockerId} = ${a} AND ${schema.blocks.blockedId} = ${b}) OR (${schema.blocks.blockerId} = ${b} AND ${schema.blocks.blockedId} = ${a})`
    )
    .limit(1);
  return rows.length > 0;
}

/** Creates a club. The creator becomes its owner and first member. */
export async function createClubAction(
  input: CreateClubInput
): Promise<PlatformActionResponse<{ slug: string }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  if (!(await featureOn()))
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };

  const parsed = createClubSchema.safeParse(input);
  if (!parsed.success)
    return invalid(parsed.error.issues[0]?.message || "Invalid club.");
  const { name, description, rules, topicTitleId } = parsed.data;

  const base = slugifyClubName(name);
  if (!base) return invalid("Use some letters or numbers in the name.");

  const filtered = await checkUserText(name, description, ...rules);
  if (filtered) return invalid(filtered);

  const limit = await checkRateLimit({
    key: `user:${userId}:club_create`,
    maxAttempts: await postingLimit(userId, 3),
    windowMs: 24 * 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  if (topicTitleId) {
    const writable = await assertWritableTitle(topicTitleId);
    if (!writable.ok) return { success: false, error: writable.error };
  }

  try {
    const [{ owned }] = await db
      .select({ owned: sql<number>`count(*)::int` })
      .from(schema.clubs)
      .where(eq(schema.clubs.ownerId, userId));
    if (Number(owned) >= MAX_OWNED_CLUBS) {
      return {
        success: false,
        error: `You can own up to ${MAX_OWNED_CLUBS} clubs.`,
      };
    }

    const taken = await db
      .select({ slug: schema.clubs.slug })
      .from(schema.clubs)
      .where(
        sql`${schema.clubs.slug} = ${base} OR ${schema.clubs.slug} LIKE ${base + "-%"}`
      );
    const slug = nextFreeSlug(base, new Set(taken.map((t) => t.slug)));

    await db.transaction(async (tx) => {
      const [club] = await tx
        .insert(schema.clubs)
        .values({
          slug,
          name,
          description,
          rules,
          topicTitleId: topicTitleId ?? null,
          ownerId: userId,
          memberCount: 1,
        })
        .returning({ id: schema.clubs.id });
      await tx
        .insert(schema.clubMembers)
        .values({ clubId: club.id, userId, role: "owner" });
    });
    revalidatePath(CLUBS_PATH);
    return { success: true, data: { slug } };
  } catch (err) {
    logger.error("createClubAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Joins a club. */
export async function joinClubAction(input: {
  clubId: string;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  if (!(await featureOn()))
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  const parsed = clubIdSchema.safeParse(input);
  if (!parsed.success) return invalid("Invalid club.");

  const limit = await checkRateLimit({
    key: `user:${userId}:club_join`,
    maxAttempts: 60,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  try {
    const club = await loadClub(parsed.data.clubId);
    if (!club || club.adminHidden)
      return { success: false, error: "That club is gone." };
    await db.transaction(async (tx) => {
      await tx
        .insert(schema.clubMembers)
        .values({ clubId: club.id, userId, role: "member" })
        .onConflictDoNothing();
      await queryRows(buildRecountClubQuery(club.id), tx);
    });
    revalidatePath(`${CLUBS_PATH}/${club.slug}`);
    revalidatePath(CLUBS_PATH);
    return { success: true };
  } catch (err) {
    logger.error("joinClubAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Leaves a club. Owners can't leave their own club. */
export async function leaveClubAction(input: {
  clubId: string;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser({ allowlistedAction: "delete_post" });
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  const parsed = clubIdSchema.safeParse(input);
  if (!parsed.success) return invalid("Invalid club.");

  try {
    const club = await loadClub(parsed.data.clubId);
    if (!club) return { success: false, error: "That club is gone." };
    if ((await roleIn(club.id, userId)) === "owner") {
      return { success: false, error: "Owners can't leave their own club." };
    }
    await db.transaction(async (tx) => {
      await tx
        .delete(schema.clubMembers)
        .where(
          and(
            eq(schema.clubMembers.clubId, club.id),
            eq(schema.clubMembers.userId, userId)
          )
        );
      await queryRows(buildRecountClubQuery(club.id), tx);
    });
    revalidatePath(`${CLUBS_PATH}/${club.slug}`);
    revalidatePath(CLUBS_PATH);
    return { success: true };
  } catch (err) {
    logger.error("leaveClubAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Posts in a club. Members only. */
export async function createClubPostAction(
  input: CreateClubPostInput
): Promise<PlatformActionResponse<{ id: string }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  if (!(await featureOn()))
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };

  const parsed = createClubPostSchema.safeParse(input);
  if (!parsed.success)
    return invalid(parsed.error.issues[0]?.message || "Invalid post.");
  const { clubId, body, isSpoiler, titleId } = parsed.data;

  const filtered = await checkUserText(body);
  if (filtered) return invalid(filtered);

  const limit = await checkRateLimit({
    key: `user:${userId}:club_post`,
    maxAttempts: await postingLimit(userId, 20),
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  if (titleId) {
    const writable = await assertWritableTitle(titleId);
    if (!writable.ok) return { success: false, error: writable.error };
  }

  try {
    const club = await loadClub(clubId);
    if (!club || club.adminHidden)
      return { success: false, error: "That club is gone." };
    if (!(await roleIn(club.id, userId))) {
      return { success: false, error: "Join the club to post." };
    }
    const id = await db.transaction(async (tx) => {
      const [post] = await tx
        .insert(schema.clubPosts)
        .values({
          clubId: club.id,
          userId,
          body,
          isSpoiler,
          titleId: titleId ?? null,
        })
        .returning({ id: schema.clubPosts.id });
      await queryRows(buildRecountClubQuery(club.id), tx);
      return post.id;
    });
    await awardBestEffort(userId, "club_post", id);
    revalidatePath(`${CLUBS_PATH}/${club.slug}`);
    return { success: true, data: { id } };
  } catch (err) {
    logger.error("createClubPostAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Replies to a club post. Members only. Notifies the post's author. */
export async function createClubReplyAction(input: {
  postId: string;
  body: string;
}): Promise<PlatformActionResponse<{ id: string }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  if (!(await featureOn()))
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };

  const parsed = createClubReplySchema.safeParse(input);
  if (!parsed.success)
    return invalid(parsed.error.issues[0]?.message || "Invalid reply.");
  const { postId, body } = parsed.data;

  const filtered = await checkUserText(body);
  if (filtered) return invalid(filtered);

  const limit = await checkRateLimit({
    key: `user:${userId}:club_reply`,
    maxAttempts: await postingLimit(userId, 60),
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success)
    return { success: false, error: RATE_LIMIT_ERROR, code: "rate_limited" };

  try {
    const [post] = await db
      .select({
        id: schema.clubPosts.id,
        clubId: schema.clubPosts.clubId,
        authorId: schema.clubPosts.userId,
        slug: schema.clubs.slug,
        adminHidden: schema.clubs.adminHidden,
      })
      .from(schema.clubPosts)
      .innerJoin(schema.clubs, eq(schema.clubs.id, schema.clubPosts.clubId))
      .where(eq(schema.clubPosts.id, postId))
      .limit(1);
    if (!post || post.adminHidden)
      return { success: false, error: "That post is gone." };
    if (!(await roleIn(post.clubId, userId))) {
      return { success: false, error: "Join the club to reply." };
    }
    if (await blockedEitherWay(userId, post.authorId)) {
      return { success: false, error: "You can't reply to this post." };
    }

    const id = await db.transaction(async (tx) => {
      const [reply] = await tx
        .insert(schema.clubReplies)
        .values({ postId: post.id, userId, body })
        .returning({ id: schema.clubReplies.id });
      await queryRows(buildRecountRepliesQuery(post.id), tx);
      return reply.id;
    });

    try {
      await queryRows(
        buildClubReplyNotificationQuery({ postId: post.id, actorId: userId })
      );
    } catch (err) {
      logger.warn("club reply notification failed", err);
    }
    revalidatePath(`${CLUBS_PATH}/${post.slug}/post/${post.id}`);
    return { success: true, data: { id } };
  } catch (err) {
    logger.error("createClubReplyAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Pins or unpins a post. Club owner and moderators only. */
export async function toggleClubPinAction(input: {
  postId: string;
}): Promise<PlatformActionResponse<{ pinned: boolean }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  if (!(await featureOn()))
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  const parsed = clubPostIdSchema.safeParse(input);
  if (!parsed.success) return invalid("Invalid post.");

  try {
    const [post] = await db
      .select({
        id: schema.clubPosts.id,
        clubId: schema.clubPosts.clubId,
        isPinned: schema.clubPosts.isPinned,
        slug: schema.clubs.slug,
      })
      .from(schema.clubPosts)
      .innerJoin(schema.clubs, eq(schema.clubs.id, schema.clubPosts.clubId))
      .where(eq(schema.clubPosts.id, parsed.data.postId))
      .limit(1);
    if (!post) return { success: false, error: "That post is gone." };
    if (!canModerate(await roleIn(post.clubId, userId))) {
      return { success: false, error: "Only club moderators can pin posts." };
    }
    if (!post.isPinned) {
      const [{ pinned }] = await db
        .select({ pinned: sql<number>`count(*)::int` })
        .from(schema.clubPosts)
        .where(
          and(
            eq(schema.clubPosts.clubId, post.clubId),
            eq(schema.clubPosts.isPinned, true)
          )
        );
      if (Number(pinned) >= MAX_PINNED_POSTS) {
        return {
          success: false,
          error: `A club can pin up to ${MAX_PINNED_POSTS} posts.`,
        };
      }
    }
    await db
      .update(schema.clubPosts)
      .set({ isPinned: !post.isPinned })
      .where(eq(schema.clubPosts.id, post.id));
    revalidatePath(`${CLUBS_PATH}/${post.slug}`);
    return { success: true, data: { pinned: !post.isPinned } };
  } catch (err) {
    logger.error("toggleClubPinAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Deletes a post: its author, club moderators, or an admin (audited). */
export async function deleteClubPostAction(input: {
  postId: string;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser({ allowlistedAction: "delete_post" });
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  const parsed = clubPostIdSchema.safeParse(input);
  if (!parsed.success) return invalid("Invalid post.");

  try {
    const [post] = await db
      .select({
        id: schema.clubPosts.id,
        clubId: schema.clubPosts.clubId,
        authorId: schema.clubPosts.userId,
        slug: schema.clubs.slug,
      })
      .from(schema.clubPosts)
      .innerJoin(schema.clubs, eq(schema.clubs.id, schema.clubPosts.clubId))
      .where(eq(schema.clubPosts.id, parsed.data.postId))
      .limit(1);
    if (!post) return { success: false, error: "That post is gone." };

    const role = await roleIn(post.clubId, userId);
    const viewerIsAdmin = await isAdmin(userId);
    if (
      !canDeleteClubContent({
        viewerId: userId,
        authorId: post.authorId,
        viewerRole: role,
        viewerIsAdmin,
      })
    ) {
      return { success: false, error: "You can't delete this post." };
    }
    await db.transaction(async (tx) => {
      await tx.delete(schema.clubPosts).where(eq(schema.clubPosts.id, post.id));
      await queryRows(buildRecountClubQuery(post.clubId), tx);
    });
    if (post.authorId !== userId && !canModerate(role) && viewerIsAdmin) {
      await writeAuditLog({
        adminId: userId,
        action: "delete_club_post",
        targetType: "club_post",
        targetId: post.id,
        details: { clubId: post.clubId, authorId: post.authorId },
      });
    }
    revalidatePath(`${CLUBS_PATH}/${post.slug}`);
    return { success: true };
  } catch (err) {
    logger.error("deleteClubPostAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Deletes a reply: its author, club moderators, or an admin (audited). */
export async function deleteClubReplyAction(input: {
  replyId: string;
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser({
    allowlistedAction: "delete_comment",
  });
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  const parsed = clubReplyIdSchema.safeParse(input);
  if (!parsed.success) return invalid("Invalid reply.");

  try {
    const [reply] = await db
      .select({
        id: schema.clubReplies.id,
        postId: schema.clubReplies.postId,
        authorId: schema.clubReplies.userId,
        clubId: schema.clubPosts.clubId,
        slug: schema.clubs.slug,
      })
      .from(schema.clubReplies)
      .innerJoin(
        schema.clubPosts,
        eq(schema.clubPosts.id, schema.clubReplies.postId)
      )
      .innerJoin(schema.clubs, eq(schema.clubs.id, schema.clubPosts.clubId))
      .where(eq(schema.clubReplies.id, parsed.data.replyId))
      .limit(1);
    if (!reply) return { success: false, error: "That reply is gone." };

    const role = await roleIn(reply.clubId, userId);
    const viewerIsAdmin = await isAdmin(userId);
    if (
      !canDeleteClubContent({
        viewerId: userId,
        authorId: reply.authorId,
        viewerRole: role,
        viewerIsAdmin,
      })
    ) {
      return { success: false, error: "You can't delete this reply." };
    }
    await db.transaction(async (tx) => {
      await tx
        .delete(schema.clubReplies)
        .where(eq(schema.clubReplies.id, reply.id));
      await queryRows(buildRecountRepliesQuery(reply.postId), tx);
    });
    if (reply.authorId !== userId && !canModerate(role) && viewerIsAdmin) {
      await writeAuditLog({
        adminId: userId,
        action: "delete_club_reply",
        targetType: "club_reply",
        targetId: reply.id,
        details: { clubId: reply.clubId, authorId: reply.authorId },
      });
    }
    revalidatePath(`${CLUBS_PATH}/${reply.slug}/post/${reply.postId}`);
    return { success: true };
  } catch (err) {
    logger.error("deleteClubReplyAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Club owner only: makes a member a moderator, or back. */
export async function setClubMemberRoleAction(input: {
  clubId: string;
  userId: string;
  role: "moderator" | "member";
}): Promise<PlatformActionResponse> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  if (!(await featureOn()))
    return { success: false, error: FEATURE_OFF_ERROR, code: "disabled" };
  const parsed = setClubRoleSchema.safeParse(input);
  if (!parsed.success) return invalid("Invalid member.");
  const { clubId, role } = parsed.data;

  try {
    const club = await loadClub(clubId);
    if (!club) return { success: false, error: "That club is gone." };
    if ((await roleIn(club.id, userId)) !== "owner") {
      return { success: false, error: "Only the owner can change roles." };
    }
    if (parsed.data.userId === userId) {
      return { success: false, error: "You're the owner." };
    }
    const updated = await db
      .update(schema.clubMembers)
      .set({ role })
      .where(
        and(
          eq(schema.clubMembers.clubId, club.id),
          eq(schema.clubMembers.userId, parsed.data.userId),
          inArray(schema.clubMembers.role, ["moderator", "member"])
        )
      )
      .returning({ userId: schema.clubMembers.userId });
    if (updated.length === 0) {
      return { success: false, error: "That person isn't a member." };
    }
    revalidatePath(`${CLUBS_PATH}/${club.slug}`);
    return { success: true };
  } catch (err) {
    logger.error("setClubMemberRoleAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

/** Admin only: hides a club from everyone (or shows it again). Audited. */
export async function toggleClubHiddenAction(input: {
  clubId: string;
}): Promise<PlatformActionResponse<{ hidden: boolean }>> {
  const guard = await requireActiveUser();
  if (!guard.ok)
    return { success: false, error: guard.error, code: guard.code };
  const userId = guard.user.user.id;
  // Admin moderation stays available when the clubs switch is off,
  // like deletes, so content can still be cleaned up.
  if (!(await isAdmin(userId)))
    return { success: false, error: "Admins only." };
  const parsed = clubIdSchema.safeParse(input);
  if (!parsed.success) return invalid("Invalid club.");

  try {
    const [row] = await db
      .update(schema.clubs)
      .set({ adminHidden: sql`NOT ${schema.clubs.adminHidden}` })
      .where(eq(schema.clubs.id, parsed.data.clubId))
      .returning({ hidden: schema.clubs.adminHidden, slug: schema.clubs.slug });
    if (!row) return { success: false, error: "That club is gone." };
    await writeAuditLog({
      adminId: userId,
      action: row.hidden ? "hide_club" : "unhide_club",
      targetType: "club",
      targetId: parsed.data.clubId,
    });
    revalidatePath(CLUBS_PATH);
    revalidatePath(`${CLUBS_PATH}/${row.slug}`);
    return { success: true, data: { hidden: row.hidden } };
  } catch (err) {
    logger.error("toggleClubHiddenAction error", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
