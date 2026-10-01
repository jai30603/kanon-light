import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, or, desc, sql, ilike } from "drizzle-orm";

export interface GroupSummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  isPublic: boolean;
  memberCount: number;
  createdAt: Date;
  owner: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
  };
  viewerMembership?: {
    role: "owner" | "member";
    status: "pending" | "accepted";
  } | null;
}

export interface GroupDetail extends GroupSummary {
  updatedAt: Date;
  isGated: boolean;
}

export interface GroupMemberItem {
  id: string;
  userId: string;
  username: string;
  displayName: string | null;
  avatarColor: string;
  role: "owner" | "member";
  status: "pending" | "accepted";
  joinedAt: Date;
}

export interface GroupPostItem {
  id: string;
  groupId: string;
  postTitle: string | null;
  body: string;
  createdAt: Date;
  author: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
  };
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * Encodes cursor (createdAt ISO string + ID)
 */
export function encodeCursor(date: Date, id: string): string {
  return Buffer.from(`${date.toISOString()}|${id}`).toString("base64");
}

/**
 * Decodes cursor
 */
export function decodeCursor(
  cursor: string
): { date: Date; id: string } | null {
  try {
    const raw = Buffer.from(cursor, "base64").toString("utf-8");
    const parts = raw.split("|");
    if (parts.length === 2) {
      const [isoStr, id] = parts;
      const date = new Date(isoStr);
      if (!id || isNaN(date.getTime())) return null;
      return { date, id };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Browse public groups with optional search and cursor pagination
 */
export async function browsePublicGroups(options: {
  cursor?: string | null;
  limit?: number;
  search?: string | null;
  viewerId?: string | null;
}): Promise<PaginatedResult<GroupSummary>> {
  const limit = Math.min(Math.max(options.limit || 12, 1), 50);
  const { cursor, search, viewerId } = options;

  const whereConditions = [eq(schema.groups.isPublic, true)];

  if (search && search.trim().length >= 1) {
    const trimmed = search.trim();
    whereConditions.push(
      or(
        ilike(schema.groups.name, `%${trimmed}%`),
        ilike(schema.groups.slug, `%${trimmed}%`),
        ilike(schema.groups.description, `%${trimmed}%`)
      )!
    );
  }

  if (cursor) {
    const parsed = decodeCursor(cursor);
    if (parsed) {
      whereConditions.push(
        sql`(${schema.groups.createdAt}, ${schema.groups.id}) < (${parsed.date.toISOString()}, ${parsed.id}::uuid)`
      );
    }
  }

  const rows = await db
    .select({
      id: schema.groups.id,
      slug: schema.groups.slug,
      name: schema.groups.name,
      description: schema.groups.description,
      isPublic: schema.groups.isPublic,
      memberCount: schema.groups.memberCount,
      createdAt: schema.groups.createdAt,
      ownerId: schema.groups.ownerId,
      ownerUsername: schema.profiles.username,
      ownerDisplayName: schema.profiles.displayName,
      ownerAvatarColor: schema.profiles.avatarColor,
    })
    .from(schema.groups)
    .innerJoin(schema.profiles, eq(schema.groups.ownerId, schema.profiles.id))
    .where(and(...whereConditions))
    .orderBy(desc(schema.groups.createdAt), desc(schema.groups.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);

  // If viewerId is provided, batch query viewer's membership in these groups
  const viewerMembershipMap = new Map<
    string,
    { role: "owner" | "member"; status: "pending" | "accepted" }
  >();

  if (viewerId && pageRows.length > 0) {
    const groupIds = pageRows.map((g) => g.id);
    const memberships = await db
      .select({
        groupId: schema.groupMembers.groupId,
        role: schema.groupMembers.role,
        status: schema.groupMembers.status,
      })
      .from(schema.groupMembers)
      .where(
        and(
          eq(schema.groupMembers.userId, viewerId),
          sql`${schema.groupMembers.groupId} IN ${groupIds}`
        )
      );

    for (const m of memberships) {
      viewerMembershipMap.set(m.groupId, {
        role: m.role as "owner" | "member",
        status: m.status as "pending" | "accepted",
      });
    }
  }

  const items: GroupSummary[] = pageRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    isPublic: row.isPublic,
    memberCount: row.memberCount,
    createdAt: row.createdAt,
    owner: {
      id: row.ownerId,
      username: row.ownerUsername,
      displayName: row.ownerDisplayName,
      avatarColor: row.ownerAvatarColor,
    },
    viewerMembership: viewerMembershipMap.get(row.id) || null,
  }));

  const last = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && last ? encodeCursor(last.createdAt, last.id) : null;

  return {
    items,
    nextCursor,
    hasMore,
  };
}

/**
 * Get all groups the current user is an accepted member of
 */
export async function getMyGroups(userId: string): Promise<GroupSummary[]> {
  const rows = await db
    .select({
      id: schema.groups.id,
      slug: schema.groups.slug,
      name: schema.groups.name,
      description: schema.groups.description,
      isPublic: schema.groups.isPublic,
      memberCount: schema.groups.memberCount,
      createdAt: schema.groups.createdAt,
      ownerId: schema.groups.ownerId,
      ownerUsername: schema.profiles.username,
      ownerDisplayName: schema.profiles.displayName,
      ownerAvatarColor: schema.profiles.avatarColor,
      memberRole: schema.groupMembers.role,
      memberStatus: schema.groupMembers.status,
    })
    .from(schema.groupMembers)
    .innerJoin(schema.groups, eq(schema.groupMembers.groupId, schema.groups.id))
    .innerJoin(schema.profiles, eq(schema.groups.ownerId, schema.profiles.id))
    .where(
      and(
        eq(schema.groupMembers.userId, userId),
        eq(schema.groupMembers.status, "accepted")
      )
    )
    .orderBy(desc(schema.groupMembers.joinedAt));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    isPublic: row.isPublic,
    memberCount: row.memberCount,
    createdAt: row.createdAt,
    owner: {
      id: row.ownerId,
      username: row.ownerUsername,
      displayName: row.ownerDisplayName,
      avatarColor: row.ownerAvatarColor,
    },
    viewerMembership: {
      role: row.memberRole as "owner" | "member",
      status: row.memberStatus as "pending" | "accepted",
    },
  }));
}

/**
 * Get group detail by slug with privacy gating logic
 */
export async function getGroupBySlug(
  slug: string,
  viewerId?: string | null
): Promise<GroupDetail | null> {
  const groupRows = await db
    .select({
      id: schema.groups.id,
      slug: schema.groups.slug,
      name: schema.groups.name,
      description: schema.groups.description,
      isPublic: schema.groups.isPublic,
      memberCount: schema.groups.memberCount,
      ownerId: schema.groups.ownerId,
      createdAt: schema.groups.createdAt,
      updatedAt: schema.groups.updatedAt,
      ownerUsername: schema.profiles.username,
      ownerDisplayName: schema.profiles.displayName,
      ownerAvatarColor: schema.profiles.avatarColor,
    })
    .from(schema.groups)
    .innerJoin(schema.profiles, eq(schema.groups.ownerId, schema.profiles.id))
    .where(eq(schema.groups.slug, slug))
    .limit(1);

  const group = groupRows[0];
  if (!group) return null;

  let viewerMembership: {
    role: "owner" | "member";
    status: "pending" | "accepted";
  } | null = null;

  if (viewerId) {
    const memRows = await db
      .select({
        role: schema.groupMembers.role,
        status: schema.groupMembers.status,
      })
      .from(schema.groupMembers)
      .where(
        and(
          eq(schema.groupMembers.groupId, group.id),
          eq(schema.groupMembers.userId, viewerId)
        )
      )
      .limit(1);

    if (memRows.length > 0) {
      viewerMembership = {
        role: memRows[0].role as "owner" | "member",
        status: memRows[0].status as "pending" | "accepted",
      };
    }
  }

  // Determine if content is gated:
  // If private group, viewer must be owner or accepted member
  const isOwner = viewerId ? group.ownerId === viewerId : false;
  const isAcceptedMember = viewerMembership?.status === "accepted";
  const isGated = !group.isPublic && !isOwner && !isAcceptedMember;

  return {
    id: group.id,
    slug: group.slug,
    name: group.name,
    description: group.description,
    isPublic: group.isPublic,
    memberCount: group.memberCount,
    createdAt: group.createdAt,
    updatedAt: group.updatedAt,
    isGated,
    owner: {
      id: group.ownerId,
      username: group.ownerUsername,
      displayName: group.ownerDisplayName,
      avatarColor: group.ownerAvatarColor,
    },
    viewerMembership,
  };
}

/**
 * Get accepted members of a group with cursor pagination
 */
export async function getGroupMembers(options: {
  groupId: string;
  cursor?: string | null;
  limit?: number;
  viewerId?: string | null;
}): Promise<PaginatedResult<GroupMemberItem>> {
  const limit = Math.min(Math.max(options.limit || 20, 1), 50);
  const { groupId, cursor, viewerId } = options;

  // Verify access: group must be public OR viewer is accepted member/owner
  const group = await db
    .select({
      isPublic: schema.groups.isPublic,
      ownerId: schema.groups.ownerId,
    })
    .from(schema.groups)
    .where(eq(schema.groups.id, groupId))
    .limit(1);

  if (group.length === 0) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  if (!group[0].isPublic) {
    if (!viewerId) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    const isOwner = group[0].ownerId === viewerId;
    if (!isOwner) {
      const isMember = await db
        .select({ id: schema.groupMembers.id })
        .from(schema.groupMembers)
        .where(
          and(
            eq(schema.groupMembers.groupId, groupId),
            eq(schema.groupMembers.userId, viewerId),
            eq(schema.groupMembers.status, "accepted")
          )
        )
        .limit(1);

      if (isMember.length === 0) {
        return { items: [], nextCursor: null, hasMore: false };
      }
    }
  }

  const whereConditions = [
    eq(schema.groupMembers.groupId, groupId),
    eq(schema.groupMembers.status, "accepted"),
  ];

  if (cursor) {
    const parsed = decodeCursor(cursor);
    if (parsed) {
      whereConditions.push(
        sql`(${schema.groupMembers.joinedAt}, ${schema.groupMembers.id}) < (${parsed.date.toISOString()}, ${parsed.id}::uuid)`
      );
    }
  }

  const rows = await db
    .select({
      id: schema.groupMembers.id,
      userId: schema.groupMembers.userId,
      role: schema.groupMembers.role,
      status: schema.groupMembers.status,
      joinedAt: schema.groupMembers.joinedAt,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
    })
    .from(schema.groupMembers)
    .innerJoin(
      schema.profiles,
      eq(schema.groupMembers.userId, schema.profiles.id)
    )
    .where(and(...whereConditions))
    .orderBy(
      sql`CASE WHEN ${schema.groupMembers.role} = 'owner' THEN 0 ELSE 1 END`,
      desc(schema.groupMembers.joinedAt),
      desc(schema.groupMembers.id)
    )
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);

  const items: GroupMemberItem[] = pageRows.map((row) => ({
    id: row.id,
    userId: row.userId,
    username: row.username,
    displayName: row.displayName,
    avatarColor: row.avatarColor,
    role: row.role as "owner" | "member",
    status: row.status as "pending" | "accepted",
    joinedAt: row.joinedAt,
  }));

  const last = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && last ? encodeCursor(last.joinedAt, last.id) : null;

  return {
    items,
    nextCursor,
    hasMore,
  };
}

/**
 * List pending join requests for a private group (owner only)
 */
export async function listPendingJoinRequests(
  groupId: string,
  viewerId: string
): Promise<GroupMemberItem[]> {
  // Verify viewer is owner
  const group = await db
    .select({ ownerId: schema.groups.ownerId })
    .from(schema.groups)
    .where(eq(schema.groups.id, groupId))
    .limit(1);

  if (group.length === 0 || group[0].ownerId !== viewerId) {
    return [];
  }

  const rows = await db
    .select({
      id: schema.groupMembers.id,
      userId: schema.groupMembers.userId,
      role: schema.groupMembers.role,
      status: schema.groupMembers.status,
      joinedAt: schema.groupMembers.joinedAt,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
    })
    .from(schema.groupMembers)
    .innerJoin(
      schema.profiles,
      eq(schema.groupMembers.userId, schema.profiles.id)
    )
    .where(
      and(
        eq(schema.groupMembers.groupId, groupId),
        eq(schema.groupMembers.status, "pending")
      )
    )
    .orderBy(desc(schema.groupMembers.joinedAt));

  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    username: row.username,
    displayName: row.displayName,
    avatarColor: row.avatarColor,
    role: row.role as "owner" | "member",
    status: "pending",
    joinedAt: row.joinedAt,
  }));
}

/**
 * Get discussion feed (group_post rows) for a group with cursor pagination
 */
export async function getGroupFeed(options: {
  groupId: string;
  cursor?: string | null;
  limit?: number;
  viewerId?: string | null;
}): Promise<PaginatedResult<GroupPostItem>> {
  const limit = Math.min(Math.max(options.limit || 20, 1), 50);
  const { groupId, cursor, viewerId } = options;

  // Verify visibility
  const group = await db
    .select({
      isPublic: schema.groups.isPublic,
      ownerId: schema.groups.ownerId,
    })
    .from(schema.groups)
    .where(eq(schema.groups.id, groupId))
    .limit(1);

  if (group.length === 0) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  if (!group[0].isPublic) {
    if (!viewerId) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    const isOwner = group[0].ownerId === viewerId;
    if (!isOwner) {
      const isMember = await db
        .select({ id: schema.groupMembers.id })
        .from(schema.groupMembers)
        .where(
          and(
            eq(schema.groupMembers.groupId, groupId),
            eq(schema.groupMembers.userId, viewerId),
            eq(schema.groupMembers.status, "accepted")
          )
        )
        .limit(1);

      if (isMember.length === 0) {
        return { items: [], nextCursor: null, hasMore: false };
      }
    }
  }

  const whereConditions = [
    eq(schema.posts.groupId, groupId),
    eq(schema.posts.postType, "group_post"),
  ];

  if (cursor) {
    const parsed = decodeCursor(cursor);
    if (parsed) {
      whereConditions.push(
        sql`(${schema.posts.createdAt}, ${schema.posts.id}) < (${parsed.date.toISOString()}, ${parsed.id}::uuid)`
      );
    }
  }

  const rows = await db
    .select({
      id: schema.posts.id,
      groupId: schema.posts.groupId,
      postTitle: schema.posts.postTitle,
      body: schema.posts.body,
      createdAt: schema.posts.createdAt,
      userId: schema.posts.userId,
      username: schema.profiles.username,
      displayName: schema.profiles.displayName,
      avatarColor: schema.profiles.avatarColor,
    })
    .from(schema.posts)
    .innerJoin(schema.profiles, eq(schema.posts.userId, schema.profiles.id))
    .where(and(...whereConditions))
    .orderBy(desc(schema.posts.createdAt), desc(schema.posts.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);

  const items: GroupPostItem[] = pageRows.map((row) => ({
    id: row.id,
    groupId: row.groupId!,
    postTitle: row.postTitle,
    body: row.body!,
    createdAt: row.createdAt,
    author: {
      id: row.userId,
      username: row.username,
      displayName: row.displayName,
      avatarColor: row.avatarColor,
    },
  }));

  const last = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && last ? encodeCursor(last.createdAt, last.id) : null;

  return {
    items,
    nextCursor,
    hasMore,
  };
}
