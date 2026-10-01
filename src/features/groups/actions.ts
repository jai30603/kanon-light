"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-user";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createGroupSchema,
  updateGroupSchema,
  deleteGroupSchema,
  joinGroupSchema,
  respondJoinRequestSchema,
  leaveGroupSchema,
  removeMemberSchema,
  createGroupPostSchema,
  deleteGroupPostSchema,
} from "@/lib/validation/groups";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Generate a URL-safe slug from a group name
 */
function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remove accents
    .replace(/[^a-z0-9]+/g, "-") // Replace non-alphanumerics with hyphens
    .replace(/^-+|-+$/g, ""); // Trim leading/trailing hyphens

  return base.slice(0, 50) || "group";
}

/**
 * Create a new community group
 */
export async function createGroupAction(
  input: unknown
): Promise<ActionResponse<{ slug: string; id: string }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required to create a group.",
      };
    }

    const parseResult = createGroupSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid group input",
      };
    }

    const { name, description, isPublic } = parseResult.data;

    // Rate limiting: 10 group creations / 1 hour per user
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:create_group`,
      maxAttempts: 10,
      windowMs: 60 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error:
          "Rate limit exceeded. Please wait a bit before creating another group.",
      };
    }

    // Determine unique slug
    let candidateSlug = slugify(name);
    const existingSlugs = await db
      .select({ slug: schema.groups.slug })
      .from(schema.groups)
      .where(eq(schema.groups.slug, candidateSlug))
      .limit(1);

    if (existingSlugs.length > 0) {
      const suffix = Math.random().toString(36).substring(2, 6);
      candidateSlug = `${candidateSlug}-${suffix}`;
    }

    // Create group and owner membership atomically
    const [createdGroup] = await db
      .insert(schema.groups)
      .values({
        slug: candidateSlug,
        name,
        description: description || null,
        isPublic,
        ownerId: session.user.id,
        memberCount: 1,
      })
      .returning({ id: schema.groups.id, slug: schema.groups.slug });

    await db.insert(schema.groupMembers).values({
      groupId: createdGroup.id,
      userId: session.user.id,
      role: "owner",
      status: "accepted",
      joinedAt: new Date(),
    });

    revalidatePath("/kanongram");
    revalidatePath(`/groups/${createdGroup.slug}`);

    return {
      success: true,
      data: {
        id: createdGroup.id,
        slug: createdGroup.slug,
      },
    };
  } catch (err) {
    console.error("createGroupAction error:", err);
    return {
      success: false,
      error: "An unexpected error occurred while creating the group.",
    };
  }
}

/**
 * Update an existing group (owner only)
 */
export async function updateGroupAction(
  input: unknown
): Promise<ActionResponse<{ slug: string }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required.",
      };
    }

    const parseResult = updateGroupSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error:
          parseResult.error.issues[0]?.message || "Invalid group update data",
      };
    }

    const { groupId, name, description, isPublic } = parseResult.data;

    const group = await db
      .select({
        id: schema.groups.id,
        ownerId: schema.groups.ownerId,
        slug: schema.groups.slug,
      })
      .from(schema.groups)
      .where(eq(schema.groups.id, groupId))
      .limit(1);

    if (group.length === 0 || group[0].ownerId !== session.user.id) {
      return {
        success: false,
        error: "Group not found or you are not authorized to edit it.",
      };
    }

    await db
      .update(schema.groups)
      .set({
        name,
        description: description || null,
        isPublic,
        updatedAt: new Date(),
      })
      .where(eq(schema.groups.id, groupId));

    revalidatePath(`/groups/${group[0].slug}`);
    revalidatePath("/kanongram");

    return {
      success: true,
      data: { slug: group[0].slug },
    };
  } catch (err) {
    console.error("updateGroupAction error:", err);
    return {
      success: false,
      error: "An unexpected error occurred while updating the group.",
    };
  }
}

/**
 * Delete a group (owner only)
 */
export async function deleteGroupAction(
  input: unknown
): Promise<ActionResponse<{ deleted: boolean }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required.",
      };
    }

    const parseResult = deleteGroupSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid group ID",
      };
    }

    const { groupId } = parseResult.data;

    const group = await db
      .select({
        id: schema.groups.id,
        ownerId: schema.groups.ownerId,
        slug: schema.groups.slug,
      })
      .from(schema.groups)
      .where(eq(schema.groups.id, groupId))
      .limit(1);

    if (group.length === 0 || group[0].ownerId !== session.user.id) {
      return {
        success: false,
        error: "Group not found or you are not authorized to delete it.",
      };
    }

    await db.delete(schema.groups).where(eq(schema.groups.id, groupId));

    revalidatePath("/kanongram");
    revalidatePath(`/groups/${group[0].slug}`);

    return {
      success: true,
      data: { deleted: true },
    };
  } catch (err) {
    console.error("deleteGroupAction error:", err);
    return {
      success: false,
      error: "An unexpected error occurred while deleting the group.",
    };
  }
}

/**
 * Request to join a group or join directly if public
 */
export async function joinGroupAction(
  input: unknown
): Promise<
  ActionResponse<{ status: "pending" | "accepted"; role: "owner" | "member" }>
> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required to join a group.",
      };
    }

    const parseResult = joinGroupSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid join request",
      };
    }

    const { groupId } = parseResult.data;

    // Verify group exists
    const groupRows = await db
      .select({
        id: schema.groups.id,
        isPublic: schema.groups.isPublic,
        ownerId: schema.groups.ownerId,
        slug: schema.groups.slug,
      })
      .from(schema.groups)
      .where(eq(schema.groups.id, groupId))
      .limit(1);

    const group = groupRows[0];
    if (!group) {
      return {
        success: false,
        error: "Group not found.",
      };
    }

    // Check if already a member or pending
    const existing = await db
      .select({
        id: schema.groupMembers.id,
        role: schema.groupMembers.role,
        status: schema.groupMembers.status,
      })
      .from(schema.groupMembers)
      .where(
        and(
          eq(schema.groupMembers.groupId, groupId),
          eq(schema.groupMembers.userId, session.user.id)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return {
        success: true,
        data: {
          status: existing[0].status as "pending" | "accepted",
          role: existing[0].role as "owner" | "member",
        },
      };
    }

    // Rate limiting: 30 group joins / 10 mins
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:join_group`,
      maxAttempts: 30,
      windowMs: 10 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error:
          "Rate limit exceeded. Please wait a moment before joining another group.",
      };
    }

    const targetStatus: "pending" | "accepted" = group.isPublic
      ? "accepted"
      : "pending";

    await db.insert(schema.groupMembers).values({
      groupId,
      userId: session.user.id,
      role: "member",
      status: targetStatus,
      joinedAt: new Date(),
    });

    revalidatePath(`/groups/${group.slug}`);
    revalidatePath("/kanongram");

    return {
      success: true,
      data: {
        status: targetStatus,
        role: "member",
      },
    };
  } catch (err) {
    console.error("joinGroupAction error:", err);
    return {
      success: false,
      error: "An unexpected error occurred while joining the group.",
    };
  }
}

/**
 * Respond to a pending join request (owner only)
 */
export async function respondToJoinRequestAction(
  input: unknown
): Promise<ActionResponse<{ accepted: boolean }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required.",
      };
    }

    const parseResult = respondJoinRequestSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid response data",
      };
    }

    const { groupId, userId, accept } = parseResult.data;

    // Verify current user is group owner
    const group = await db
      .select({
        id: schema.groups.id,
        ownerId: schema.groups.ownerId,
        slug: schema.groups.slug,
      })
      .from(schema.groups)
      .where(eq(schema.groups.id, groupId))
      .limit(1);

    if (group.length === 0 || group[0].ownerId !== session.user.id) {
      return {
        success: false,
        error: "You are not authorized to manage join requests for this group.",
      };
    }

    if (accept) {
      await db
        .update(schema.groupMembers)
        .set({
          status: "accepted",
          respondedAt: new Date(),
        })
        .where(
          and(
            eq(schema.groupMembers.groupId, groupId),
            eq(schema.groupMembers.userId, userId)
          )
        );
    } else {
      await db
        .delete(schema.groupMembers)
        .where(
          and(
            eq(schema.groupMembers.groupId, groupId),
            eq(schema.groupMembers.userId, userId)
          )
        );
    }

    revalidatePath(`/groups/${group[0].slug}`);
    revalidatePath("/kanongram");

    return {
      success: true,
      data: { accepted: accept },
    };
  } catch (err) {
    console.error("respondToJoinRequestAction error:", err);
    return {
      success: false,
      error: "An unexpected error occurred while responding to join request.",
    };
  }
}

/**
 * Leave a group (self only, owner is blocked)
 */
export async function leaveGroupAction(
  input: unknown
): Promise<ActionResponse<{ left: boolean }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required.",
      };
    }

    const parseResult = leaveGroupSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid group ID",
      };
    }

    const { groupId } = parseResult.data;

    // Check membership and role
    const membership = await db
      .select({
        id: schema.groupMembers.id,
        role: schema.groupMembers.role,
        slug: schema.groups.slug,
      })
      .from(schema.groupMembers)
      .innerJoin(
        schema.groups,
        eq(schema.groupMembers.groupId, schema.groups.id)
      )
      .where(
        and(
          eq(schema.groupMembers.groupId, groupId),
          eq(schema.groupMembers.userId, session.user.id)
        )
      )
      .limit(1);

    if (membership.length === 0) {
      return {
        success: false,
        error: "You are not a member of this group.",
      };
    }

    // STRICT CONSTRAINT: Owner cannot leave their own group
    if (membership[0].role === "owner") {
      return {
        success: false,
        error:
          "Group owners cannot leave their own group. You can delete the group instead.",
      };
    }

    await db
      .delete(schema.groupMembers)
      .where(
        and(
          eq(schema.groupMembers.groupId, groupId),
          eq(schema.groupMembers.userId, session.user.id)
        )
      );

    revalidatePath(`/groups/${membership[0].slug}`);
    revalidatePath("/kanongram");

    return {
      success: true,
      data: { left: true },
    };
  } catch (err) {
    console.error("leaveGroupAction error:", err);
    return {
      success: false,
      error: "An unexpected error occurred while leaving the group.",
    };
  }
}

/**
 * Remove a member from a group (owner only, cannot target self)
 */
export async function removeMemberAction(
  input: unknown
): Promise<ActionResponse<{ removed: boolean }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required.",
      };
    }

    const parseResult = removeMemberSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid input",
      };
    }

    const { groupId, userId } = parseResult.data;

    if (userId === session.user.id) {
      return {
        success: false,
        error:
          "You cannot remove yourself. Group owners cannot leave their own group.",
      };
    }

    // Verify current user is owner
    const group = await db
      .select({
        id: schema.groups.id,
        ownerId: schema.groups.ownerId,
        slug: schema.groups.slug,
      })
      .from(schema.groups)
      .where(eq(schema.groups.id, groupId))
      .limit(1);

    if (group.length === 0 || group[0].ownerId !== session.user.id) {
      return {
        success: false,
        error: "You are not authorized to remove members from this group.",
      };
    }

    await db
      .delete(schema.groupMembers)
      .where(
        and(
          eq(schema.groupMembers.groupId, groupId),
          eq(schema.groupMembers.userId, userId)
        )
      );

    revalidatePath(`/groups/${group[0].slug}`);
    revalidatePath("/kanongram");

    return {
      success: true,
      data: { removed: true },
    };
  } catch (err) {
    console.error("removeMemberAction error:", err);
    return {
      success: false,
      error: "An unexpected error occurred while removing the member.",
    };
  }
}

/**
 * Create a discussion post in a group (accepted members/owner only)
 */
export async function createGroupPostAction(
  input: unknown
): Promise<ActionResponse<{ postId: string }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required to post in a group.",
      };
    }

    const parseResult = createGroupPostSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid post data",
      };
    }

    const { groupId, postTitle, body } = parseResult.data;

    // Verify user is an accepted member or owner of the group
    const membership = await db
      .select({
        role: schema.groupMembers.role,
        status: schema.groupMembers.status,
        slug: schema.groups.slug,
      })
      .from(schema.groupMembers)
      .innerJoin(
        schema.groups,
        eq(schema.groupMembers.groupId, schema.groups.id)
      )
      .where(
        and(
          eq(schema.groupMembers.groupId, groupId),
          eq(schema.groupMembers.userId, session.user.id),
          eq(schema.groupMembers.status, "accepted")
        )
      )
      .limit(1);

    if (membership.length === 0) {
      return {
        success: false,
        error:
          "You must be an accepted member of this group to post discussions.",
      };
    }

    // Rate limiting: 40 posts / 10 mins
    const rateLimit = await checkRateLimit({
      key: `user:${session.user.id}:group_post`,
      maxAttempts: 40,
      windowMs: 10 * 60 * 1000,
    });

    if (!rateLimit.success) {
      return {
        success: false,
        error:
          "Rate limit exceeded. Please wait a moment before creating another post.",
      };
    }

    const [post] = await db
      .insert(schema.posts)
      .values({
        userId: session.user.id,
        postType: "group_post",
        groupId,
        postTitle: postTitle || null,
        body,
        createdAt: new Date(),
      })
      .returning({ id: schema.posts.id });

    revalidatePath(`/groups/${membership[0].slug}`);

    return {
      success: true,
      data: { postId: post.id },
    };
  } catch (err) {
    console.error("createGroupPostAction error:", err);
    return {
      success: false,
      error: "An unexpected error occurred while creating group post.",
    };
  }
}

/**
 * Delete a discussion post (post author or group owner)
 */
export async function deleteGroupPostAction(
  input: unknown
): Promise<ActionResponse<{ deleted: boolean }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return {
        success: false,
        error: "Authentication required.",
      };
    }

    const parseResult = deleteGroupPostSchema.safeParse(input);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid post ID",
      };
    }

    const { postId } = parseResult.data;

    // Fetch post and parent group
    const postRows = await db
      .select({
        id: schema.posts.id,
        userId: schema.posts.userId,
        groupId: schema.posts.groupId,
        groupOwnerId: schema.groups.ownerId,
        groupSlug: schema.groups.slug,
      })
      .from(schema.posts)
      .leftJoin(schema.groups, eq(schema.posts.groupId, schema.groups.id))
      .where(eq(schema.posts.id, postId))
      .limit(1);

    const post = postRows[0];
    if (!post) {
      return {
        success: false,
        error: "Post not found.",
      };
    }

    const isAuthor = post.userId === session.user.id;
    const isGroupOwner = post.groupOwnerId === session.user.id;

    if (!isAuthor && !isGroupOwner) {
      return {
        success: false,
        error: "You are not authorized to delete this post.",
      };
    }

    await db.delete(schema.posts).where(eq(schema.posts.id, postId));

    if (post.groupSlug) {
      revalidatePath(`/groups/${post.groupSlug}`);
    }

    return {
      success: true,
      data: { deleted: true },
    };
  } catch (err) {
    console.error("deleteGroupPostAction error:", err);
    return {
      success: false,
      error: "An unexpected error occurred while deleting the post.",
    };
  }
}
