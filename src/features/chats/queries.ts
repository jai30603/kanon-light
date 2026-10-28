import { db } from "@/db";
import * as schema from "@/db/schema";
import { and, desc, eq, inArray, lt, or, sql } from "drizzle-orm";

import type { FeedPost } from "@/features/feed/queries";

export interface ConversationParticipantInfo {
  id: string;
  userId: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  isSuspended?: boolean;
  role: "owner" | "member";
  status: "pending" | "accepted";
  lastReadAt: string | null;
  joinedAt: string;
  leftAt: string | null;
}

export interface ChatSharedPost {
  isAvailable: boolean;
  post?: FeedPost;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderUsername: string;
  senderDisplayName: string | null;
  senderAvatarColor: string;
  body: string | null;
  sharedPostId?: string | null;
  sharedPost?: ChatSharedPost | null;
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  type: "direct" | "group";
  name: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  myStatus: "pending" | "accepted";
  myRole: "owner" | "member";
  myLastReadAt: string | null;
  otherParticipant: ConversationParticipantInfo | null;
  participants: ConversationParticipantInfo[];
  lastMessage: {
    id: string;
    body: string | null;
    sharedPostId?: string | null;
    createdAt: string;
    senderId: string;
    senderUsername: string;
  } | null;
  isUnread: boolean;
  isBlocked: boolean;
  isBlockedByMe: boolean;
  isBlockedByThem: boolean;
}

export interface MutualFollowerUser {
  id: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  bio: string | null;
}

/**
 * Check if User A blocked User B or User B blocked User A
 */
export async function checkBlockStatus(
  userA: string,
  userB: string
): Promise<{ isBlocked: boolean; blockedByA: boolean; blockedByB: boolean }> {
  const blockRows = await db
    .select()
    .from(schema.blocks)
    .where(
      or(
        and(
          eq(schema.blocks.blockerId, userA),
          eq(schema.blocks.blockedId, userB)
        ),
        and(
          eq(schema.blocks.blockerId, userB),
          eq(schema.blocks.blockedId, userA)
        )
      )
    );

  const blockedByA = blockRows.some((r) => r.blockerId === userA);
  const blockedByB = blockRows.some((r) => r.blockerId === userB);

  return {
    isBlocked: blockRows.length > 0,
    blockedByA,
    blockedByB,
  };
}

/**
 * Check if a follow relationship exists between two users
 * Returns { mutual: boolean, userAFollowsB: boolean, userBFollowsA: boolean }
 */
export async function checkFollowRelationship(
  userA: string,
  userB: string
): Promise<{
  mutual: boolean;
  userAFollowsB: boolean;
  userBFollowsA: boolean;
  eitherFollows: boolean;
}> {
  const followRows = await db
    .select()
    .from(schema.follows)
    .where(
      and(
        or(
          and(
            eq(schema.follows.followerId, userA),
            eq(schema.follows.followingId, userB)
          ),
          and(
            eq(schema.follows.followerId, userB),
            eq(schema.follows.followingId, userA)
          )
        ),
        eq(schema.follows.status, "accepted")
      )
    );

  const userAFollowsB = followRows.some(
    (r) => r.followerId === userA && r.followingId === userB
  );
  const userBFollowsA = followRows.some(
    (r) => r.followerId === userB && r.followingId === userA
  );

  return {
    mutual: userAFollowsB && userBFollowsA,
    userAFollowsB,
    userBFollowsA,
    eitherFollows: userAFollowsB || userBFollowsA,
  };
}

/**
 * List all users who mutually follow the current user
 * Used for Group creation member selection
 */
export async function listMutualFollowers(
  userId: string
): Promise<MutualFollowerUser[]> {
  // 1. Get users that current user follows
  const followingRows = await db
    .select({ followingId: schema.follows.followingId })
    .from(schema.follows)
    .where(
      and(
        eq(schema.follows.followerId, userId),
        eq(schema.follows.status, "accepted")
      )
    );

  if (followingRows.length === 0) return [];
  const followingIds = followingRows.map((r) => r.followingId);

  // 2. Filter by users who also follow current user
  const mutualRows = await db
    .select({ followerId: schema.follows.followerId })
    .from(schema.follows)
    .where(
      and(
        eq(schema.follows.followingId, userId),
        eq(schema.follows.status, "accepted"),
        inArray(schema.follows.followerId, followingIds)
      )
    );

  if (mutualRows.length === 0) return [];
  const mutualIds = mutualRows.map((r) => r.followerId);

  // 3. Fetch user profile details
  const profileRows = await db
    .select({
      id: schema.profiles.id,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      bio: schema.profiles.bio,
    })
    .from(schema.profiles)
    .where(
      and(
        inArray(schema.profiles.id, mutualIds),
        eq(schema.profiles.isSuspended, false)
      )
    )
    .orderBy(schema.profiles.username);

  return profileRows;
}

/**
 * List accepted conversations for the current user
 */
export async function listConversations(
  userId: string
): Promise<ConversationSummary[]> {
  // 1. Find all active accepted conversation IDs for user
  const myParticipantRows = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.userId, userId),
        eq(schema.conversationParticipants.status, "accepted"),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    );

  if (myParticipantRows.length === 0) return [];

  const conversationIds = myParticipantRows.map((r) => r.conversationId);
  const myParticipantMap = new Map(
    myParticipantRows.map((r) => [r.conversationId, r])
  );

  // 2. Fetch conversations
  const convRows = await db
    .select()
    .from(schema.conversations)
    .where(inArray(schema.conversations.id, conversationIds))
    .orderBy(desc(schema.conversations.updatedAt));

  // 3. Fetch all participants for these conversations
  const allParticipants = await db
    .select({
      id: schema.conversationParticipants.id,
      conversationId: schema.conversationParticipants.conversationId,
      userId: schema.conversationParticipants.userId,
      role: schema.conversationParticipants.role,
      status: schema.conversationParticipants.status,
      lastReadAt: schema.conversationParticipants.lastReadAt,
      joinedAt: schema.conversationParticipants.joinedAt,
      leftAt: schema.conversationParticipants.leftAt,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      isSuspended: schema.profiles.isSuspended,
    })
    .from(schema.conversationParticipants)
    .innerJoin(
      schema.profiles,
      eq(schema.conversationParticipants.userId, schema.profiles.id)
    )
    .where(
      and(
        inArray(
          schema.conversationParticipants.conversationId,
          conversationIds
        ),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    );

  const participantsByConv = new Map<string, ConversationParticipantInfo[]>();
  for (const p of allParticipants) {
    const list = participantsByConv.get(p.conversationId) || [];
    list.push({
      id: p.id,
      userId: p.userId,
      username: p.username,
      displayName: p.displayName,
      avatarColor: p.avatarColor,
      isSuspended: Boolean(p.isSuspended),
      role: p.role as "owner" | "member",
      status: p.status as "pending" | "accepted",
      lastReadAt: p.lastReadAt ? p.lastReadAt.toISOString() : null,
      joinedAt: p.joinedAt.toISOString(),
      leftAt: p.leftAt ? p.leftAt.toISOString() : null,
    });
    participantsByConv.set(p.conversationId, list);
  }

  // 4. Fetch latest message for each conversation
  const messageRows = await db
    .select({
      id: schema.messages.id,
      conversationId: schema.messages.conversationId,
      senderId: schema.messages.senderId,
      sharedPostId: schema.messages.sharedPostId,
      body: schema.messages.body,
      createdAt: schema.messages.createdAt,
      senderUsername: schema.profiles.username,
    })
    .from(schema.messages)
    .innerJoin(
      schema.profiles,
      eq(schema.messages.senderId, schema.profiles.id)
    )
    .where(inArray(schema.messages.conversationId, conversationIds))
    .orderBy(desc(schema.messages.createdAt));

  const latestMessageByConv = new Map<
    string,
    {
      id: string;
      body: string | null;
      sharedPostId?: string | null;
      createdAt: string;
      senderId: string;
      senderUsername: string;
    }
  >();
  for (const m of messageRows) {
    if (!latestMessageByConv.has(m.conversationId)) {
      latestMessageByConv.set(m.conversationId, {
        id: m.id,
        body: m.body || (m.sharedPostId ? "Shared a post" : null),
        sharedPostId: m.sharedPostId,
        createdAt: m.createdAt.toISOString(),
        senderId: m.senderId,
        senderUsername: m.senderUsername,
      });
    }
  }

  // 5. Check blocking status for direct conversations
  const directOtherUserIds = convRows
    .filter((c) => c.type === "direct")
    .map((c) => {
      const parts = participantsByConv.get(c.id) || [];
      const other = parts.find((p) => p.userId !== userId);
      return other?.userId;
    })
    .filter((id): id is string => Boolean(id));

  const blockedByMeSet = new Set<string>();
  const blockedByThemSet = new Set<string>();
  if (directOtherUserIds.length > 0) {
    const blocks = await db
      .select()
      .from(schema.blocks)
      .where(
        or(
          and(
            eq(schema.blocks.blockerId, userId),
            inArray(schema.blocks.blockedId, directOtherUserIds)
          ),
          and(
            inArray(schema.blocks.blockerId, directOtherUserIds),
            eq(schema.blocks.blockedId, userId)
          )
        )
      );
    for (const b of blocks) {
      if (b.blockerId === userId) {
        blockedByMeSet.add(b.blockedId);
      } else {
        blockedByThemSet.add(b.blockerId);
      }
    }
  }

  // 6. Assemble summaries
  return convRows.map((c) => {
    const myPart = myParticipantMap.get(c.id)!;
    const parts = participantsByConv.get(c.id) || [];
    const otherPart =
      c.type === "direct"
        ? parts.find((p) => p.userId !== userId) || null
        : null;
    const lastMsg = latestMessageByConv.get(c.id) || null;

    const myLastReadMs = myPart.lastReadAt
      ? myPart.lastReadAt.getTime()
      : myPart.joinedAt.getTime();
    const lastMsgMs = lastMsg ? new Date(lastMsg.createdAt).getTime() : 0;
    const isUnread =
      Boolean(lastMsg) &&
      lastMsg!.senderId !== userId &&
      lastMsgMs > myLastReadMs;

    const isBlockedByMe = Boolean(
      otherPart && blockedByMeSet.has(otherPart.userId)
    );
    const isBlockedByThem = Boolean(
      otherPart && blockedByThemSet.has(otherPart.userId)
    );
    const isBlocked = isBlockedByMe || isBlockedByThem;

    return {
      id: c.id,
      type: c.type as "direct" | "group",
      name: c.name,
      createdBy: c.createdBy,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      myStatus: myPart.status as "pending" | "accepted",
      myRole: myPart.role as "owner" | "member",
      myLastReadAt: myPart.lastReadAt ? myPart.lastReadAt.toISOString() : null,
      otherParticipant: otherPart,
      participants: parts,
      lastMessage: lastMsg,
      isUnread,
      isBlocked,
      isBlockedByMe,
      isBlockedByThem,
    };
  });
}

/**
 * List message requests (pending direct conversations where current user is recipient)
 */
export async function listMessageRequests(
  userId: string
): Promise<ConversationSummary[]> {
  // 1. Find pending participant rows for user
  const myPendingRows = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.userId, userId),
        eq(schema.conversationParticipants.status, "pending"),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    );

  if (myPendingRows.length === 0) return [];

  const conversationIds = myPendingRows.map((r) => r.conversationId);
  const myParticipantMap = new Map(
    myPendingRows.map((r) => [r.conversationId, r])
  );

  // 2. Fetch conversations
  const convRows = await db
    .select()
    .from(schema.conversations)
    .where(inArray(schema.conversations.id, conversationIds))
    .orderBy(desc(schema.conversations.updatedAt));

  // 3. Fetch participants
  const allParticipants = await db
    .select({
      id: schema.conversationParticipants.id,
      conversationId: schema.conversationParticipants.conversationId,
      userId: schema.conversationParticipants.userId,
      role: schema.conversationParticipants.role,
      status: schema.conversationParticipants.status,
      lastReadAt: schema.conversationParticipants.lastReadAt,
      joinedAt: schema.conversationParticipants.joinedAt,
      leftAt: schema.conversationParticipants.leftAt,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      isSuspended: schema.profiles.isSuspended,
    })
    .from(schema.conversationParticipants)
    .innerJoin(
      schema.profiles,
      eq(schema.conversationParticipants.userId, schema.profiles.id)
    )
    .where(
      inArray(schema.conversationParticipants.conversationId, conversationIds)
    );

  const participantsByConv = new Map<string, ConversationParticipantInfo[]>();
  for (const p of allParticipants) {
    const list = participantsByConv.get(p.conversationId) || [];
    list.push({
      id: p.id,
      userId: p.userId,
      username: p.username,
      displayName: p.displayName,
      avatarColor: p.avatarColor,
      isSuspended: Boolean(p.isSuspended),
      role: p.role as "owner" | "member",
      status: p.status as "pending" | "accepted",
      lastReadAt: p.lastReadAt ? p.lastReadAt.toISOString() : null,
      joinedAt: p.joinedAt.toISOString(),
      leftAt: p.leftAt ? p.leftAt.toISOString() : null,
    });
    participantsByConv.set(p.conversationId, list);
  }

  // 4. Fetch first/latest message
  const messageRows = await db
    .select({
      id: schema.messages.id,
      conversationId: schema.messages.conversationId,
      senderId: schema.messages.senderId,
      sharedPostId: schema.messages.sharedPostId,
      body: schema.messages.body,
      createdAt: schema.messages.createdAt,
      senderUsername: schema.profiles.username,
    })
    .from(schema.messages)
    .innerJoin(
      schema.profiles,
      eq(schema.messages.senderId, schema.profiles.id)
    )
    .where(inArray(schema.messages.conversationId, conversationIds))
    .orderBy(desc(schema.messages.createdAt));

  const latestMessageByConv = new Map<
    string,
    {
      id: string;
      body: string | null;
      sharedPostId?: string | null;
      createdAt: string;
      senderId: string;
      senderUsername: string;
    }
  >();
  for (const m of messageRows) {
    if (!latestMessageByConv.has(m.conversationId)) {
      latestMessageByConv.set(m.conversationId, {
        id: m.id,
        body: m.body || (m.sharedPostId ? "Shared a post" : null),
        sharedPostId: m.sharedPostId,
        createdAt: m.createdAt.toISOString(),
        senderId: m.senderId,
        senderUsername: m.senderUsername,
      });
    }
  }

  return convRows.map((c) => {
    const myPart = myParticipantMap.get(c.id)!;
    const parts = participantsByConv.get(c.id) || [];
    const otherPart = parts.find((p) => p.userId !== userId) || null;
    const lastMsg = latestMessageByConv.get(c.id) || null;

    return {
      id: c.id,
      type: c.type as "direct" | "group",
      name: c.name,
      createdBy: c.createdBy,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      myStatus: "pending",
      myRole: myPart.role as "owner" | "member",
      myLastReadAt: null,
      otherParticipant: otherPart,
      participants: parts,
      lastMessage: lastMsg,
      isUnread: true,
      isBlocked: false,
      isBlockedByMe: false,
      isBlockedByThem: false,
    };
  });
}

/**
 * Get details for a single conversation
 */
export async function getConversation(
  conversationId: string,
  userId: string
): Promise<ConversationSummary | null> {
  const [conv] = await db
    .select()
    .from(schema.conversations)
    .where(eq(schema.conversations.id, conversationId))
    .limit(1);

  if (!conv) return null;

  // Fetch participant info for current user
  const [myPart] = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, userId),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    )
    .limit(1);

  if (!myPart) return null;

  // Fetch all participants
  const participants = await db
    .select({
      id: schema.conversationParticipants.id,
      conversationId: schema.conversationParticipants.conversationId,
      userId: schema.conversationParticipants.userId,
      role: schema.conversationParticipants.role,
      status: schema.conversationParticipants.status,
      lastReadAt: schema.conversationParticipants.lastReadAt,
      joinedAt: schema.conversationParticipants.joinedAt,
      leftAt: schema.conversationParticipants.leftAt,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      isSuspended: schema.profiles.isSuspended,
    })
    .from(schema.conversationParticipants)
    .innerJoin(
      schema.profiles,
      eq(schema.conversationParticipants.userId, schema.profiles.id)
    )
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    );

  const participantList: ConversationParticipantInfo[] = participants.map(
    (p) => ({
      id: p.id,
      userId: p.userId,
      username: p.username,
      displayName: p.displayName,
      avatarColor: p.avatarColor,
      isSuspended: Boolean(p.isSuspended),
      role: p.role as "owner" | "member",
      status: p.status as "pending" | "accepted",
      lastReadAt: p.lastReadAt ? p.lastReadAt.toISOString() : null,
      joinedAt: p.joinedAt.toISOString(),
      leftAt: p.leftAt ? p.leftAt.toISOString() : null,
    })
  );

  const otherPart =
    conv.type === "direct"
      ? participantList.find((p) => p.userId !== userId) || null
      : null;

  // Check block status
  let isBlocked = false;
  let isBlockedByMe = false;
  let isBlockedByThem = false;
  if (otherPart) {
    const blockCheck = await checkBlockStatus(userId, otherPart.userId);
    isBlocked = blockCheck.isBlocked;
    isBlockedByMe = blockCheck.blockedByA;
    isBlockedByThem = blockCheck.blockedByB;
  }

  // Get last message
  const [lastMsgRow] = await db
    .select({
      id: schema.messages.id,
      sharedPostId: schema.messages.sharedPostId,
      body: schema.messages.body,
      createdAt: schema.messages.createdAt,
      senderId: schema.messages.senderId,
      senderUsername: schema.profiles.username,
    })
    .from(schema.messages)
    .innerJoin(
      schema.profiles,
      eq(schema.messages.senderId, schema.profiles.id)
    )
    .where(eq(schema.messages.conversationId, conversationId))
    .orderBy(desc(schema.messages.createdAt))
    .limit(1);

  const lastMsg = lastMsgRow
    ? {
        id: lastMsgRow.id,
        body:
          lastMsgRow.body || (lastMsgRow.sharedPostId ? "Shared a post" : null),
        sharedPostId: lastMsgRow.sharedPostId,
        createdAt: lastMsgRow.createdAt.toISOString(),
        senderId: lastMsgRow.senderId,
        senderUsername: lastMsgRow.senderUsername,
      }
    : null;

  return {
    id: conv.id,
    type: conv.type as "direct" | "group",
    name: conv.name,
    createdBy: conv.createdBy,
    createdAt: conv.createdAt.toISOString(),
    updatedAt: conv.updatedAt.toISOString(),
    myStatus: myPart.status as "pending" | "accepted",
    myRole: myPart.role as "owner" | "member",
    myLastReadAt: myPart.lastReadAt ? myPart.lastReadAt.toISOString() : null,
    otherParticipant: otherPart,
    participants: participantList,
    lastMessage: lastMsg,
    isUnread: false,
    isBlocked,
    isBlockedByMe,
    isBlockedByThem,
  };
}

/**
 * Get messages for a conversation (cursor-paginated, chronologically ascending)
 */
export async function getConversationMessages(
  conversationId: string,
  userId: string,
  cursor?: string,
  limit = 50
): Promise<{ messages: ChatMessage[]; nextCursor: string | null }> {
  // 1. Verify user is accepted participant
  const [part] = await db
    .select()
    .from(schema.conversationParticipants)
    .where(
      and(
        eq(schema.conversationParticipants.conversationId, conversationId),
        eq(schema.conversationParticipants.userId, userId),
        eq(schema.conversationParticipants.status, "accepted"),
        sql`${schema.conversationParticipants.leftAt} IS NULL`
      )
    )
    .limit(1);

  if (!part) {
    return { messages: [], nextCursor: null };
  }

  const conditions = [eq(schema.messages.conversationId, conversationId)];
  if (cursor) {
    const cursorDate = new Date(cursor);
    conditions.push(lt(schema.messages.createdAt, cursorDate));
  }

  // Query descending to paginate previous messages
  const rows = await db
    .select({
      id: schema.messages.id,
      conversationId: schema.messages.conversationId,
      senderId: schema.messages.senderId,
      sharedPostId: schema.messages.sharedPostId,
      body: schema.messages.body,
      createdAt: schema.messages.createdAt,
      senderUsername: schema.profiles.username,
      senderDisplayName: schema.profiles.displayName,
      senderAvatarColor: schema.profiles.avatarColor,
    })
    .from(schema.messages)
    .innerJoin(
      schema.profiles,
      eq(schema.messages.senderId, schema.profiles.id)
    )
    .where(and(...conditions))
    .orderBy(desc(schema.messages.createdAt))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;

  let nextCursor: string | null = null;
  if (hasMore && pageRows.length > 0) {
    const oldest = pageRows[pageRows.length - 1];
    nextCursor = oldest.createdAt.toISOString();
  }

  // Hydrate shared posts if any exist in the page
  const sharedPostIds = pageRows
    .map((r) => r.sharedPostId)
    .filter((id): id is string => Boolean(id));

  const { getPostsByIds } = await import("@/features/feed/queries");
  const postMap =
    sharedPostIds.length > 0
      ? await getPostsByIds(sharedPostIds, userId)
      : new Map();

  // Reverse to chronological order (oldest -> newest) for thread display
  const chronological = pageRows.reverse().map((r) => ({
    id: r.id,
    conversationId: r.conversationId,
    senderId: r.senderId,
    senderUsername: r.senderUsername,
    senderDisplayName: r.senderDisplayName,
    senderAvatarColor: r.senderAvatarColor,
    body: r.body,
    sharedPostId: r.sharedPostId,
    sharedPost: r.sharedPostId
      ? postMap.get(r.sharedPostId) || { isAvailable: false }
      : null,
    createdAt: r.createdAt.toISOString(),
  }));

  return {
    messages: chronological,
    nextCursor,
  };
}

/**
 * Get total unread conversations count for a user (for badges)
 */
export async function getUnreadConversationCount(
  userId: string
): Promise<number> {
  const conversations = await listConversations(userId);
  return conversations.filter((c) => c.isUnread).length;
}

/**
 * List all users blocked by the current user
 */
export async function listBlockedUsers(userId: string) {
  return await db
    .select({
      id: schema.blocks.id,
      blockedId: schema.blocks.blockedId,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
      createdAt: schema.blocks.createdAt,
    })
    .from(schema.blocks)
    .innerJoin(schema.profiles, eq(schema.blocks.blockedId, schema.profiles.id))
    .where(eq(schema.blocks.blockerId, userId))
    .orderBy(desc(schema.blocks.createdAt));
}
