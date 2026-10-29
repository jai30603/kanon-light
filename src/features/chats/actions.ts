"use server";

import { after } from "next/server";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  startDirectConversationSchema,
  sendMessageSchema,
  createGroupChatSchema,
  addGroupMemberSchema,
  removeGroupMemberSchema,
  blockUserSchema,
  sharePostToConversationSchema,
} from "@/lib/validation/chats";
import {
  checkBlockStatus,
  checkFollowRelationship,
  type ConversationSummary,
  type ChatMessage,
  type MutualFollowerUser,
} from "./queries";
import { shouldNotifyMessageRecipient } from "./rules";
import { checkRateLimit } from "@/lib/rate-limit";
import { isAdmin } from "@/features/admin/auth";
import { requireActiveUser } from "@/lib/auth/active-user";
import { z } from "zod";
import { logger } from "@/lib/logger";

export interface ChatActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
}

/**
 * Start a 1-on-1 Direct Conversation
 */
export async function startDirectConversationAction(
  rawInput: unknown
): Promise<
  ChatActionResult<{ conversationId: string; status: "pending" | "accepted" }>
> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const parseRes = startDirectConversationSchema.safeParse(rawInput);
  if (!parseRes.success) {
    return {
      success: false,
      error: parseRes.error.issues[0]?.message || "Invalid input",
    };
  }

  const { targetUserId } = parseRes.data;
  const firstMessage = (parseRes.data.firstMessage ||
    parseRes.data.firstMessageBody)!;
  const currentUserId = session.user.id;

  if (targetUserId === currentUserId) {
    return {
      success: false,
      error: "You cannot start a conversation with yourself.",
    };
  }

  // Refuse targeting a suspended user
  const [targetUser] = await db
    .select({ isSuspended: schema.profiles.isSuspended })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, targetUserId))
    .limit(1);

  if (targetUser?.isSuspended) {
    return {
      success: false,
      error: "This account is unavailable.",
    };
  }

  // 1. Check if either user has blocked the other
  const blockStatus = await checkBlockStatus(currentUserId, targetUserId);
  if (blockStatus.isBlocked) {
    return {
      success: false,
      error: "Unable to start conversation with this user.",
    };
  }

  // 2. Check if a direct conversation already exists between these two users
  const existingMyConvs = await db
    .select({ conversationId: schema.conversationParticipants.conversationId })
    .from(schema.conversationParticipants)
    .innerJoin(
      schema.conversations,
      eq(
        schema.conversationParticipants.conversationId,
        schema.conversations.id
      )
    )
    .where(
      and(
        eq(schema.conversationParticipants.userId, currentUserId),
        eq(schema.conversations.type, "direct"),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    );

  if (existingMyConvs.length > 0) {
    const convIds = existingMyConvs.map((c) => c.conversationId);
    const existingOther = await db
      .select({
        conversationId: schema.conversationParticipants.conversationId,
        status: schema.conversationParticipants.status,
      })
      .from(schema.conversationParticipants)
      .where(
        and(
          inArray(schema.conversationParticipants.conversationId, convIds),
          eq(schema.conversationParticipants.userId, targetUserId),
          sql`${schema.conversationParticipants.leftAt} IS NULL`
        )
      )
      .limit(1);

    if (existingOther.length > 0) {
      const convId = existingOther[0].conversationId;
      // Send the message into existing conversation
      await db.insert(schema.messages).values({
        conversationId: convId,
        senderId: currentUserId,
        body: firstMessage,
      });

      after(async () => {
        try {
          await dispatchMessageNotifications(convId, currentUserId);
        } catch (err) {
          logger.error(
            "[dispatchMessageNotifications] after() callback failed for conversationId ${convId}",
            err
          );
        }
      });

      return {
        success: true,
        data: {
          conversationId: convId,
          status: existingOther[0].status as "pending" | "accepted",
        },
      };
    }
  }

  // 3. Determine if this should be instant 'accepted' or 'pending' (message request)
  // Rule: If either user follows the other (mutual OR one-way), starts accepted.
  // If no follow relationship exists at all, starts as pending for the recipient.
  const followRel = await checkFollowRelationship(currentUserId, targetUserId);
  const recipientStatus = followRel.eitherFollows ? "accepted" : "pending";

  // 4. Create conversation, participants, and first message
  const [newConv] = await db
    .insert(schema.conversations)
    .values({
      type: "direct",
      createdBy: currentUserId,
    })
    .returning({ id: schema.conversations.id });

  // Add Sender participant (always accepted)
  await db.insert(schema.conversationParticipants).values({
    conversationId: newConv.id,
    userId: currentUserId,
    role: "member",
    status: "accepted",
    lastReadAt: sql`now()`,
  });

  // Add Recipient participant
  await db.insert(schema.conversationParticipants).values({
    conversationId: newConv.id,
    userId: targetUserId,
    role: "member",
    status: recipientStatus,
  });

  // Insert first message
  await db.insert(schema.messages).values({
    conversationId: newConv.id,
    senderId: currentUserId,
    body: firstMessage,
  });

  after(async () => {
    try {
      await dispatchMessageNotifications(newConv.id, currentUserId);
    } catch (err) {
      logger.error(
        "[dispatchMessageNotifications] after() callback failed for conversationId ${newConv.id}",
        err
      );
    }
  });

  return {
    success: true,
    data: {
      conversationId: newConv.id,
      status: recipientStatus as "pending" | "accepted",
    },
  };
}

/**
 * Accept a pending Message Request
 */
export async function acceptMessageRequestAction(
  conversationId: string
): Promise<ChatActionResult> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const [res] = await db
    .update(schema.conversationParticipants)
    .set({
      status: "accepted",
      lastReadAt: sql`now()`,
    })
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, session.user.id),
        eq(schema.conversationParticipants.status, "pending")
      )
    )
    .returning({ id: schema.conversationParticipants.id });

  if (!res) {
    return { success: false, error: "No pending request found." };
  }

  // Refuse accepting request from a suspended user
  const [senderPart] = await db
    .select({ userId: schema.conversationParticipants.userId })
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        sql`${schema.conversationParticipants.userId} != ${session.user.id}`
      )
    )
    .limit(1);

  if (senderPart) {
    const [senderUser] = await db
      .select({ isSuspended: schema.profiles.isSuspended })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, senderPart.userId))
      .limit(1);

    if (senderUser?.isSuspended) {
      return { success: false, error: "This account is unavailable." };
    }
  }

  return { success: true };
}

/**
 * Decline a pending Message Request
 */
export async function declineMessageRequestAction(
  conversationId: string
): Promise<ChatActionResult> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  // Delete the conversation row (which cascades to messages and participants)
  // Only allowed if current user is a pending participant
  const [part] = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, session.user.id),
        eq(schema.conversationParticipants.status, "pending")
      )
    )
    .limit(1);

  if (!part) {
    return { success: false, error: "No pending request found." };
  }

  await db
    .delete(schema.conversations)
    .where(eq(schema.conversations.id, conversationId));

  return { success: true };
}

/**
 * Create a Mutual-Follow-Gated Group Chat
 */
export async function createGroupChatAction(
  rawInput: unknown
): Promise<ChatActionResult<{ conversationId: string }>> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const parseRes = createGroupChatSchema.safeParse(rawInput);
  if (!parseRes.success) {
    return {
      success: false,
      error: parseRes.error.issues[0]?.message || "Invalid input",
    };
  }

  const { name, memberUserIds } = parseRes.data;
  const currentUserId = session.user.id;

  // Ensure creator didn't include themselves in memberUserIds
  const uniqueMemberIds = Array.from(
    new Set(memberUserIds.filter((id) => id !== currentUserId))
  );

  if (uniqueMemberIds.length === 0) {
    return {
      success: false,
      error: "Please select at least one member to create a group chat.",
    };
  }

  // Fetch usernames for error reporting
  const memberProfiles = await db
    .select({
      id: schema.profiles.id,
      username: schema.profiles.username,
    })
    .from(schema.profiles)
    .where(inArray(schema.profiles.id, uniqueMemberIds));

  const profileMap = new Map(memberProfiles.map((p) => [p.id, p.username]));

  // Validate EVERY member has a MUTUAL follow with creator
  for (const memberId of uniqueMemberIds) {
    const followCheck = await checkFollowRelationship(currentUserId, memberId);
    const memberName = profileMap.get(memberId) || "User";

    if (!followCheck.mutual) {
      return {
        success: false,
        error: `Cannot add @${memberName}: Group members must be mutual followers.`,
      };
    }

    const blockCheck = await checkBlockStatus(currentUserId, memberId);
    if (blockCheck.isBlocked) {
      return {
        success: false,
        error: `Cannot add @${memberName}: User is blocked.`,
      };
    }
  }

  // Create group conversation
  const [newGroup] = await db
    .insert(schema.conversations)
    .values({
      type: "group",
      name,
      createdBy: currentUserId,
    })
    .returning({ id: schema.conversations.id });

  // Add Creator as owner
  await db.insert(schema.conversationParticipants).values({
    conversationId: newGroup.id,
    userId: currentUserId,
    role: "owner",
    status: "accepted",
    lastReadAt: sql`now()`,
  });

  // Add all verified members
  for (const memberId of uniqueMemberIds) {
    await db.insert(schema.conversationParticipants).values({
      conversationId: newGroup.id,
      userId: memberId,
      role: "member",
      status: "accepted",
      lastReadAt: sql`now()`,
    });
  }

  return {
    success: true,
    data: { conversationId: newGroup.id },
  };
}

/**
 * Add a member to an existing Group Chat (Owner Only, Mutual Follow Check)
 */
export async function addGroupMemberAction(
  rawInput: unknown
): Promise<ChatActionResult> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const parseRes = addGroupMemberSchema.safeParse(rawInput);
  if (!parseRes.success) {
    return { success: false, error: "Invalid input" };
  }

  const { conversationId, userId } = parseRes.data;
  const currentUserId = session.user.id;

  // 1. Verify group exists and current user is owner
  const [conv] = await db
    .select()
    .from(schema.conversations)
    .where(
      and(
        eq(schema.conversations.id, conversationId),
        eq(schema.conversations.type, "group")
      )
    )
    .limit(1);

  if (!conv) {
    return { success: false, error: "Group chat not found." };
  }

  const [ownerPart] = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, currentUserId),
        eq(schema.conversationParticipants.role, "owner"),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    )
    .limit(1);

  if (!ownerPart) {
    return { success: false, error: "Only the group owner can add members." };
  }

  // Refuse targeting a suspended user
  const [targetUser] = await db
    .select({ isSuspended: schema.profiles.isSuspended })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, userId))
    .limit(1);

  if (targetUser?.isSuspended) {
    return { success: false, error: "This account is unavailable." };
  }

  // 2. Validate mutual follow between owner and target user
  const followCheck = await checkFollowRelationship(currentUserId, userId);
  if (!followCheck.mutual) {
    return {
      success: false,
      error: "New group members must be mutual followers with the owner.",
    };
  }

  const blockCheck = await checkBlockStatus(currentUserId, userId);
  if (blockCheck.isBlocked) {
    return { success: false, error: "Cannot add a blocked user." };
  }

  // 3. Upsert or un-leave participant row
  const [existingPart] = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, userId)
      )
    )
    .limit(1);

  if (existingPart) {
    if (existingPart.leftAt === null) {
      return {
        success: false,
        error: "User is already a member of this group.",
      };
    }
    await db
      .update(schema.conversationParticipants)
      .set({
        leftAt: null,
        joinedAt: sql`now()`,
        status: "accepted",
      })
      .where(eq(schema.conversationParticipants.id, existingPart.id));
  } else {
    await db.insert(schema.conversationParticipants).values({
      conversationId,
      userId,
      role: "member",
      status: "accepted",
      lastReadAt: sql`now()`,
    });
  }

  return { success: true };
}

/**
 * Leave a Group Chat (Non-owner soft leave)
 */
export async function leaveGroupChatAction(
  conversationId: string
): Promise<ChatActionResult> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const currentUserId = session.user.id;

  const [part] = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, currentUserId),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    )
    .limit(1);

  if (!part) {
    return {
      success: false,
      error: "You are not an active member of this group.",
    };
  }

  // Owner cannot leave without transferring ownership (consistent with club groups precedent)
  if (part.role === "owner") {
    return {
      success: false,
      error: "Owners cannot leave their group chat.",
    };
  }

  await db
    .update(schema.conversationParticipants)
    .set({
      leftAt: sql`now()`,
    })
    .where(eq(schema.conversationParticipants.id, part.id));

  return { success: true };
}

/**
 * Remove a member from a Group Chat (Owner Only)
 */
export async function removeGroupMemberAction(
  rawInput: unknown
): Promise<ChatActionResult> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const parseRes = removeGroupMemberSchema.safeParse(rawInput);
  if (!parseRes.success) {
    return { success: false, error: "Invalid input" };
  }

  const { conversationId, userId } = parseRes.data;
  const currentUserId = session.user.id;

  // Verify owner
  const [ownerPart] = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, currentUserId),
        eq(schema.conversationParticipants.role, "owner"),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    )
    .limit(1);

  if (!ownerPart) {
    return {
      success: false,
      error: "Only the group owner can remove members.",
    };
  }

  if (userId === currentUserId) {
    return { success: false, error: "Owners cannot remove themselves." };
  }

  await db
    .update(schema.conversationParticipants)
    .set({ leftAt: sql`now()` })
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, userId)
      )
    );

  return { success: true };
}

/**
 * Send a Message in an existing Conversation
 */
export async function sendMessageAction(
  rawInput: unknown
): Promise<ChatActionResult<{ messageId: string; createdAt: string }>> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const parseRes = sendMessageSchema.safeParse(rawInput);
  if (!parseRes.success) {
    return {
      success: false,
      error: parseRes.error.issues[0]?.message || "Invalid input",
    };
  }

  const { conversationId, body } = parseRes.data;
  const currentUserId = session.user.id;

  // 1. Enforce rate limit (30 messages per minute per user)
  const rateLimit = await checkRateLimit({
    key: `chat_send_${currentUserId}`,
    maxAttempts: 30,
    windowMs: 60 * 1000,
  });
  if (!rateLimit.success) {
    return {
      success: false,
      error: "You are sending messages too quickly. Please wait a moment.",
    };
  }

  // 2. Verify current user is an accepted, active participant
  const [myPart] = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, currentUserId),
        eq(schema.conversationParticipants.status, "accepted"),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    )
    .limit(1);

  if (!myPart) {
    return {
      success: false,
      error: "You are not an active participant in this conversation.",
    };
  }

  // 3. For direct conversation, verify neither party has blocked the other
  const [conv] = await db
    .select()
    .from(schema.conversations)
    .where(eq(schema.conversations.id, conversationId))
    .limit(1);

  if (!conv) {
    return { success: false, error: "Conversation not found." };
  }

  if (conv.type === "direct") {
    const [otherPart] = await db
      .select({ userId: schema.conversationParticipants.userId })
      .from(schema.conversationParticipants)
      .where(
        and(
          eq(schema.conversationParticipants.conversationId, conversationId),
          sql`${schema.conversationParticipants.userId} != ${currentUserId}`
        )
      )
      .limit(1);

    if (otherPart) {
      // Refuse targeting a suspended user in direct chat
      const [otherUser] = await db
        .select({ isSuspended: schema.profiles.isSuspended })
        .from(schema.profiles)
        .where(eq(schema.profiles.id, otherPart.userId))
        .limit(1);

      if (otherUser?.isSuspended) {
        return {
          success: false,
          error: "This account is unavailable.",
        };
      }

      const blockStatus = await checkBlockStatus(
        currentUserId,
        otherPart.userId
      );
      if (blockStatus.isBlocked) {
        return {
          success: false,
          error: "Unable to send message: conversation is blocked.",
        };
      }
    }
  }

  // 4. Insert message
  const [newMsg] = await db
    .insert(schema.messages)
    .values({
      conversationId,
      senderId: currentUserId,
      body,
    })
    .returning({
      id: schema.messages.id,
      createdAt: schema.messages.createdAt,
    });

  // Update own last_read_at
  await db
    .update(schema.conversationParticipants)
    .set({ lastReadAt: newMsg.createdAt })
    .where(eq(schema.conversationParticipants.id, myPart.id));

  // Bump conversation updated_at
  await db
    .update(schema.conversations)
    .set({ updatedAt: newMsg.createdAt })
    .where(eq(schema.conversations.id, conversationId));

  // Dispatch notifications asynchronously via after() so send response is not delayed
  after(async () => {
    try {
      await dispatchMessageNotifications(conversationId, currentUserId);
    } catch (err) {
      logger.error(
        "[dispatchMessageNotifications] after() callback failed for conversationId ${conversationId}",
        err
      );
    }
  });

  return {
    success: true,
    data: {
      messageId: newMsg.id,
      createdAt: newMsg.createdAt.toISOString(),
    },
  };
}

/**
 * Dispatch message notifications to other conversation participants.
 * Batched execution (2 queries total for 2-person or 50-person chats):
 * 1. Single SELECT query: fetches other active participants with profiles and left-joined blocks.
 * 2. Filters candidates using pure shouldNotifyMessageRecipient rule.
 * 3. Single batched INSERT query:
 *    - For accepted participants: inserts only if recipient has no UNREAD message notification for this conversation.
 *    - For pending participants: inserts only if recipient has NO message notification for this conversation at all.
 * Runs asynchronously without delaying caller; errors are caught and logged.
 */
async function dispatchMessageNotifications(
  conversationId: string,
  senderId: string
): Promise<void> {
  try {
    // 1. Single query: Fetch all other active participants with profile suspension and bidirectional block check
    const participants = await db
      .select({
        userId: schema.conversationParticipants.userId,
        status: schema.conversationParticipants.status,
        isSuspended: schema.profiles.isSuspended,
        isBlocked: sql<boolean>`CASE WHEN ${schema.blocks.id} IS NOT NULL THEN true ELSE false END`,
      })
      .from(schema.conversationParticipants)
      .innerJoin(
        schema.profiles,
        eq(schema.conversationParticipants.userId, schema.profiles.id)
      )
      .leftJoin(
        schema.blocks,
        or(
          and(
            eq(schema.blocks.blockerId, senderId),
            eq(schema.blocks.blockedId, schema.conversationParticipants.userId)
          ),
          and(
            eq(schema.blocks.blockerId, schema.conversationParticipants.userId),
            eq(schema.blocks.blockedId, senderId)
          )
        )
      )
      .where(
        and(
          eq(schema.conversationParticipants.conversationId, conversationId),
          sql`${schema.conversationParticipants.userId} != ${senderId}`,
          sql`${schema.conversationParticipants.leftAt} IS NULL`
        )
      );

    if (participants.length === 0) return;

    // Filter using pure business rule (sender, block, suspended, muted)
    const candidates = participants.filter((part) =>
      shouldNotifyMessageRecipient({
        recipientId: part.userId,
        senderId,
        recipientStatus: part.status,
        isBlocked: Boolean(part.isBlocked),
        isSuspended: Boolean(part.isSuspended),
        isMuted: false,
        hasExistingNotification: false,
      })
    );

    if (candidates.length === 0) return;

    const acceptedIds = candidates
      .filter((c) => c.status === "accepted")
      .map((c) => c.userId);
    const pendingIds = candidates
      .filter((c) => c.status === "pending")
      .map((c) => c.userId);

    const matchBranches = [];

    if (acceptedIds.length > 0) {
      matchBranches.push(
        sql`(${inArray(schema.conversationParticipants.userId, acceptedIds)} AND NOT EXISTS (
          SELECT 1 FROM ${schema.notifications} n
          WHERE n.recipient_id = ${schema.conversationParticipants.userId}
            AND n.conversation_id = ${conversationId}::uuid
            AND n.type = 'message'
            AND n.is_read = false
        ))`
      );
    }

    if (pendingIds.length > 0) {
      matchBranches.push(
        sql`(${inArray(schema.conversationParticipants.userId, pendingIds)} AND NOT EXISTS (
          SELECT 1 FROM ${schema.notifications} n
          WHERE n.recipient_id = ${schema.conversationParticipants.userId}
            AND n.conversation_id = ${conversationId}::uuid
            AND n.type = 'message'
        ))`
      );
    }

    if (matchBranches.length === 0) return;

    // 2. Single batched query: insert notifications only for recipients without existing unread / pending notifications
    await db.execute(sql`
      INSERT INTO ${schema.notifications} (recipient_id, actor_id, type, conversation_id)
      SELECT
        ${schema.conversationParticipants.userId},
        ${senderId}::uuid,
        'message',
        ${conversationId}::uuid
      FROM ${schema.conversationParticipants}
      WHERE ${schema.conversationParticipants.conversationId} = ${conversationId}::uuid
        AND (${sql.join(matchBranches, sql` OR `)})
    `);
  } catch (err) {
    logger.error(
      "[dispatchMessageNotifications] Failed for conversationId ${conversationId}",
      err
    );
  }
}

/**
 * Mark a Conversation as Read
 */
export async function markConversationReadAction(
  conversationId: string
): Promise<ChatActionResult> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  await db
    .update(schema.conversationParticipants)
    .set({ lastReadAt: sql`now()` })
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, session.user.id),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    );

  // Also mark unread message notifications for this conversation as read
  try {
    await db
      .update(schema.notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(schema.notifications.recipientId, session.user.id),
          eq(schema.notifications.conversationId, conversationId),
          eq(schema.notifications.type, "message"),
          eq(schema.notifications.isRead, false)
        )
      );
  } catch (err) {
    logger.error("Failed to mark message notifications as read", err);
  }

  return { success: true };
}

/**
 * Block a user
 */
export async function blockUserAction(
  rawInput: unknown
): Promise<ChatActionResult> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const parseRes = blockUserSchema.safeParse(rawInput);
  if (!parseRes.success) {
    return { success: false, error: "Invalid user ID" };
  }

  const targetUserId =
    typeof parseRes.data === "string"
      ? parseRes.data
      : "userId" in parseRes.data
        ? parseRes.data.userId
        : parseRes.data.targetUserId;
  const currentUserId = session.user.id;

  if (targetUserId === currentUserId) {
    return { success: false, error: "You cannot block yourself." };
  }

  // 1. Insert into blocks table
  await db
    .insert(schema.blocks)
    .values({
      blockerId: currentUserId,
      blockedId: targetUserId,
    })
    .onConflictDoNothing();

  // 2. Soft-remove blocked user from any group chats owned by the blocker
  const ownedGroups = await db
    .select({ id: schema.conversations.id })
    .from(schema.conversations)
    .where(
      and(
        eq(schema.conversations.type, "group"),
        eq(schema.conversations.createdBy, currentUserId)
      )
    );

  if (ownedGroups.length > 0) {
    const groupIds = ownedGroups.map((g) => g.id);
    await db
      .update(schema.conversationParticipants)
      .set({ leftAt: sql`now()` })
      .where(
        and(
          inArray(schema.conversationParticipants.conversationId, groupIds),
          eq(schema.conversationParticipants.userId, targetUserId)
        )
      );
  }

  return { success: true };
}

/**
 * Unblock a user
 */
export async function unblockUserAction(
  rawInput: unknown
): Promise<ChatActionResult> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const parseRes = blockUserSchema.safeParse(rawInput);
  if (!parseRes.success) {
    return { success: false, error: "Invalid user ID" };
  }

  const targetUserId =
    typeof parseRes.data === "string"
      ? parseRes.data
      : "userId" in parseRes.data
        ? parseRes.data.userId
        : parseRes.data.targetUserId;
  const currentUserId = session.user.id;

  await db
    .delete(schema.blocks)
    .where(
      and(
        eq(schema.blocks.blockerId, currentUserId),
        eq(schema.blocks.blockedId, targetUserId)
      )
    );

  return { success: true };
}

/**
 * Fetch messages for a conversation (for client-side polling & pagination)
 */
export async function getConversationMessagesAction(
  conversationId: string,
  cursor?: string
): Promise<
  ChatActionResult<{
    messages: ChatMessage[];
    nextCursor: string | null;
  }>
> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }

  const uuidParsed = z.string().uuid().safeParse(conversationId);
  if (!uuidParsed.success) {
    return { success: false, error: "Invalid conversation ID format." };
  }

  const { getConversationMessages } = await import("./queries");
  const res = await getConversationMessages(
    uuidParsed.data,
    guard.user.user.id,
    cursor
  );

  return { success: true, data: res };
}

/**
 * Fetch conversation list (for client-side polling & updates)
 */
export async function listConversationsAction(): Promise<
  ChatActionResult<ConversationSummary[]>
> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }

  const { listConversations } = await import("./queries");
  const res = await listConversations(guard.user.user.id);
  return { success: true, data: res };
}

/**
 * Fetch message requests (for client-side updates)
 */
export async function listMessageRequestsAction(): Promise<
  ChatActionResult<ConversationSummary[]>
> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }

  const { listMessageRequests } = await import("./queries");
  const res = await listMessageRequests(guard.user.user.id);
  return { success: true, data: res };
}

/**
 * Fetch mutual followers list (for Group Chat creation)
 */
export async function listMutualFollowersAction(): Promise<
  ChatActionResult<MutualFollowerUser[]>
> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }

  const { listMutualFollowers } = await import("./queries");
  const res = await listMutualFollowers(guard.user.user.id);
  return { success: true, data: res };
}

/**
 * Fetch a single conversation summary
 */
export async function getConversationAction(
  conversationId: string
): Promise<ChatActionResult<ConversationSummary | null>> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }

  const uuidParsed = z.string().uuid().safeParse(conversationId);
  if (!uuidParsed.success) {
    return { success: false, error: "Invalid conversation ID format." };
  }

  const { getConversation } = await import("./queries");
  const res = await getConversation(uuidParsed.data, guard.user.user.id);
  return { success: true, data: res };
}

/**
 * Share a Post into an existing Conversation
 */
export async function sharePostToConversationAction(
  rawInput: unknown
): Promise<ChatActionResult<{ messageId: string; createdAt: string }>> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const parseRes = sharePostToConversationSchema.safeParse(rawInput);
  if (!parseRes.success) {
    return {
      success: false,
      error: parseRes.error.issues[0]?.message || "Invalid input",
    };
  }

  const { postId, conversationId, caption } = parseRes.data;
  const currentUserId = session.user.id;

  // 1. Enforce rate limit (30 messages per minute per user, same as sendMessage)
  const rateLimit = await checkRateLimit({
    key: `chat_send_${currentUserId}`,
    maxAttempts: 30,
    windowMs: 60 * 1000,
  });
  if (!rateLimit.success) {
    return {
      success: false,
      error: "You are sending messages too quickly. Please wait a moment.",
    };
  }

  // 2. Verify current user is an accepted, active participant
  const [myPart] = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, currentUserId),
        eq(schema.conversationParticipants.status, "accepted"),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    )
    .limit(1);

  if (!myPart) {
    return {
      success: false,
      error: "You are not an active participant in this conversation.",
    };
  }

  // 3. For direct conversation, verify neither party has blocked the other
  const [conv] = await db
    .select()
    .from(schema.conversations)
    .where(eq(schema.conversations.id, conversationId))
    .limit(1);

  if (!conv) {
    return { success: false, error: "Conversation not found." };
  }

  if (conv.type === "direct") {
    const [otherPart] = await db
      .select({ userId: schema.conversationParticipants.userId })
      .from(schema.conversationParticipants)
      .where(
        and(
          eq(schema.conversationParticipants.conversationId, conversationId),
          sql`${schema.conversationParticipants.userId} != ${currentUserId}`
        )
      )
      .limit(1);

    if (otherPart) {
      // Refuse targeting a suspended user in direct chat
      const [otherUser] = await db
        .select({ isSuspended: schema.profiles.isSuspended })
        .from(schema.profiles)
        .where(eq(schema.profiles.id, otherPart.userId))
        .limit(1);

      if (otherUser?.isSuspended) {
        return {
          success: false,
          error: "This account is unavailable.",
        };
      }

      const blockStatus = await checkBlockStatus(
        currentUserId,
        otherPart.userId
      );
      if (blockStatus.isBlocked) {
        return {
          success: false,
          error: "Unable to share post: conversation is blocked.",
        };
      }
    }
  }

  // 4. Insert message with sharedPostId and optional caption body
  const trimmedCaption = caption?.trim() || null;
  const [newMsg] = await db
    .insert(schema.messages)
    .values({
      conversationId,
      senderId: currentUserId,
      sharedPostId: postId,
      body: trimmedCaption,
    })
    .returning({
      id: schema.messages.id,
      createdAt: schema.messages.createdAt,
    });

  // Update own lastReadAt
  await db
    .update(schema.conversationParticipants)
    .set({ lastReadAt: newMsg.createdAt })
    .where(eq(schema.conversationParticipants.id, myPart.id));

  // Bump conversation updatedAt
  await db
    .update(schema.conversations)
    .set({ updatedAt: newMsg.createdAt })
    .where(eq(schema.conversations.id, conversationId));

  after(async () => {
    try {
      await dispatchMessageNotifications(conversationId, currentUserId);
    } catch (err) {
      logger.error(
        "[dispatchMessageNotifications] after() callback failed for conversationId ${conversationId}",
        err
      );
    }
  });

  return {
    success: true,
    data: {
      messageId: newMsg.id,
      createdAt: newMsg.createdAt.toISOString(),
    },
  };
}

/**
 * Fetch shareable conversations for post sharing picker (accepted, unblocked)
 */
export async function listShareableConversationsAction(): Promise<
  ChatActionResult<ConversationSummary[]>
> {
  const session = await getCurrentUser();
  if (!session) {
    return { success: false, error: "Authentication required" };
  }

  const { listConversations } = await import("./queries");
  const allConvs = await listConversations(session.user.id);
  const shareable = allConvs.filter(
    (c) =>
      c.myStatus === "accepted" &&
      !c.isBlocked &&
      (c.type !== "direct" || !c.otherParticipant?.isSuspended)
  );
  return { success: true, data: shareable };
}

/**
 * Delete a message (Sender only or Admin override)
 */
export async function deleteMessageAction(
  rawInput: unknown
): Promise<ChatActionResult<{ deleted: boolean }>> {
  const guard = await requireActiveUser();
  if (!guard.ok) {
    return { success: false, error: guard.error, code: guard.code };
  }
  const session = guard.user;

  const messageId =
    typeof rawInput === "string"
      ? rawInput
      : (rawInput as { messageId?: string })?.messageId;

  if (!messageId) {
    return { success: false, error: "Invalid message ID." };
  }

  const callerIsAdmin = await isAdmin(session.user.id);

  const [message] = await db
    .select({
      id: schema.messages.id,
      senderId: schema.messages.senderId,
      conversationId: schema.messages.conversationId,
    })
    .from(schema.messages)
    .where(eq(schema.messages.id, messageId))
    .limit(1);

  if (!message) {
    return { success: false, error: "Message not found." };
  }

  if (message.senderId !== session.user.id && !callerIsAdmin) {
    return {
      success: false,
      error: "Forbidden: You cannot delete this message.",
    };
  }

  await db.delete(schema.messages).where(eq(schema.messages.id, messageId));

  return { success: true, data: { deleted: true } };
}
