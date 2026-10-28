import "server-only";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and, desc, sql, count } from "drizzle-orm";
import { MediaType } from "@/lib/types";
import { NotificationType } from "@/db/schema/notifications";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: Date;
  actor: {
    id: string;
    username: string;
    displayName: string | null;
    avatarColor: string;
  } | null;
  title?: {
    id: string;
    slug: string;
    title: string;
    type: MediaType;
  } | null;
  reviewId?: string | null;
  followId?: string | null;
  commentId?: string | null;
  postId?: string | null;
  collectionId?: string | null;
  conversationId?: string | null;
  isMessageRequest?: boolean;
  linkUrl?: string | null;
}

export interface NotificationsResult {
  notifications: NotificationItem[];
  nextCursor: string | null;
  hasMore: boolean;
  unreadCount: number;
}

export function encodeNotificationCursor(date: Date, id: string): string {
  return Buffer.from(`${date.toISOString()}|${id}`).toString("base64");
}

export function decodeNotificationCursor(
  cursor: string
): { date: Date; id: string } | null {
  try {
    const raw = Buffer.from(cursor, "base64").toString("utf-8");
    const [isoStr, id] = raw.split("|");
    if (!isoStr || !id) return null;
    const date = new Date(isoStr);
    if (isNaN(date.getTime())) return null;
    return { date, id };
  } catch {
    return null;
  }
}

export interface BuildNotificationLinkParams {
  type: NotificationType | string;
  commentCollectionId?: string | null;
  titleSlug?: string | null;
  actorUsername?: string | null;
  reviewId?: string | null;
  commentId?: string | null;
  conversationId?: string | null;
  isMessageRequest?: boolean | null;
}

/**
 * Pure function determining the navigation link for each notification type.
 */
export function buildNotificationLink(
  params: BuildNotificationLinkParams
): string | null {
  if (params.type === "post_like") {
    return "/kanongram";
  }
  if (params.type === "message") {
    if (params.isMessageRequest) {
      return "/kanongram?tab=chats&view=requests";
    }
    return params.conversationId
      ? `/kanongram?chat=${params.conversationId}`
      : "/kanongram";
  }
  if (params.type === "comment" || params.type === "reply") {
    if (params.commentCollectionId) {
      return params.commentId
        ? `/collections/${params.commentCollectionId}?comments=open&comment=${params.commentId}`
        : `/collections/${params.commentCollectionId}?comments=open`;
    }
    if (params.titleSlug) {
      const parts: string[] = [];
      if (params.reviewId) {
        parts.push(`review=${params.reviewId}`);
      }
      parts.push("comments=open");
      if (params.commentId) {
        parts.push(`comment=${params.commentId}`);
      }
      return `/title/${params.titleSlug}?${parts.join("&")}`;
    }
    return "/kanongram";
  }
  if (params.type === "review_like") {
    return params.titleSlug ? `/title/${params.titleSlug}` : null;
  }
  if (
    params.type === "follow_request" ||
    params.type === "follow_accepted" ||
    params.type === "new_follower"
  ) {
    return params.actorUsername ? `/u/${params.actorUsername}` : null;
  }
  return null;
}

/**
 * Get recipient's notifications with keyset cursor pagination
 */
export async function getNotifications(options: {
  recipientId: string;
  cursor?: string | null;
  limit?: number;
}): Promise<NotificationsResult> {
  const limit = Math.min(Math.max(options.limit || 20, 1), 50);
  const { recipientId, cursor } = options;

  const whereConditions = [eq(schema.notifications.recipientId, recipientId)];

  if (cursor) {
    const parsedCursor = decodeNotificationCursor(cursor);
    if (parsedCursor) {
      whereConditions.push(
        sql`(${schema.notifications.createdAt}, ${schema.notifications.id}) < (${parsedCursor.date.toISOString()}, ${parsedCursor.id}::uuid)`
      );
    }
  }

  // 1. Fetch raw notifications (+1 for hasMore)
  const rows = await db
    .select({
      id: schema.notifications.id,
      type: schema.notifications.type,
      isRead: schema.notifications.isRead,
      createdAt: schema.notifications.createdAt,
      followId: schema.notifications.followId,
      reviewId: schema.notifications.reviewId,
      titleId: schema.notifications.titleId,
      commentId: schema.notifications.commentId,
      postId: schema.notifications.postId,
      conversationId: schema.notifications.conversationId,
      actorId: schema.notifications.actorId,
      actorUsername: schema.profiles.username,
      actorDisplayName: schema.profiles.displayName,
      actorAvatarColor: schema.profiles.avatarColor,
      titleSlug: schema.titles.slug,
      titleName: schema.titles.title,
      titleType: schema.titles.type,
      commentCollectionId: schema.comments.collectionId,
      commentReviewId: schema.comments.reviewId,
      participantStatus: schema.conversationParticipants.status,
    })
    .from(schema.notifications)
    .leftJoin(
      schema.profiles,
      eq(schema.notifications.actorId, schema.profiles.id)
    )
    .leftJoin(schema.titles, eq(schema.notifications.titleId, schema.titles.id))
    .leftJoin(
      schema.comments,
      eq(schema.notifications.commentId, schema.comments.id)
    )
    .leftJoin(
      schema.conversationParticipants,
      and(
        eq(
          schema.notifications.conversationId,
          schema.conversationParticipants.conversationId
        ),
        eq(schema.conversationParticipants.userId, recipientId)
      )
    )
    .where(and(...whereConditions))
    .orderBy(
      desc(schema.notifications.createdAt),
      desc(schema.notifications.id)
    )
    .limit(limit + 1);

  // 2. Fetch unread count for badge
  const unreadRes = await db
    .select({ count: count() })
    .from(schema.notifications)
    .where(
      and(
        eq(schema.notifications.recipientId, recipientId),
        eq(schema.notifications.isRead, false)
      )
    );
  const unreadCount = Number(unreadRes[0]?.count || 0);

  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);

  const notifications: NotificationItem[] = pageRows.map((r) => {
    const isMessageRequest =
      r.type === "message" && r.participantStatus === "pending";
    const linkUrl = buildNotificationLink({
      type: r.type,
      commentCollectionId: r.commentCollectionId,
      titleSlug: r.titleSlug,
      actorUsername: r.actorUsername,
      reviewId: r.reviewId ?? r.commentReviewId ?? null,
      commentId: r.commentId,
      conversationId: r.conversationId,
      isMessageRequest,
    });

    return {
      id: r.id,
      type: r.type as NotificationType,
      isRead: r.isRead,
      createdAt: r.createdAt,
      actor: r.actorId
        ? {
            id: r.actorId,
            username: r.actorUsername || "user",
            displayName: r.actorDisplayName,
            avatarColor: r.actorAvatarColor || "text-primary",
          }
        : null,
      title: r.titleId
        ? {
            id: r.titleId,
            slug: r.titleSlug || "",
            title: r.titleName || "",
            type: (r.titleType as MediaType) || "anime",
          }
        : null,
      reviewId: r.reviewId ?? r.commentReviewId ?? null,
      followId: r.followId,
      commentId: r.commentId,
      postId: r.postId,
      conversationId: r.conversationId,
      collectionId: r.commentCollectionId ?? null,
      isMessageRequest,
      linkUrl,
    };
  });

  const lastItem = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && lastItem
      ? encodeNotificationCursor(lastItem.createdAt, lastItem.id)
      : null;

  return {
    notifications,
    nextCursor,
    hasMore,
    unreadCount,
  };
}

/**
 * Fast unread count query for the header notification badge
 */
export async function getUnreadNotificationsCount(
  recipientId: string
): Promise<number> {
  const [res] = await db
    .select({ count: count() })
    .from(schema.notifications)
    .where(
      and(
        eq(schema.notifications.recipientId, recipientId),
        eq(schema.notifications.isRead, false)
      )
    );
  return Number(res?.count || 0);
}

/**
 * Internal helper to create a notification with self-notification guard
 */
export async function createNotification(params: {
  recipientId: string;
  actorId?: string | null;
  type: NotificationType;
  followId?: string | null;
  reviewId?: string | null;
  titleId?: string | null;
  commentId?: string | null;
  postId?: string | null;
}): Promise<string | null> {
  // Prevent self-notifications
  if (params.actorId && params.actorId === params.recipientId) {
    return null;
  }

  const [inserted] = await db
    .insert(schema.notifications)
    .values({
      recipientId: params.recipientId,
      actorId: params.actorId ?? null,
      type: params.type,
      followId: params.followId ?? null,
      reviewId: params.reviewId ?? null,
      titleId: params.titleId ?? null,
      commentId: params.commentId ?? null,
      postId: params.postId ?? null,
      isRead: false,
    })
    .onConflictDoNothing()
    .returning({ id: schema.notifications.id });

  return inserted?.id || null;
}
