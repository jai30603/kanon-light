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
      actorId: schema.notifications.actorId,
      actorUsername: schema.profiles.username,
      actorDisplayName: schema.profiles.displayName,
      actorAvatarColor: schema.profiles.avatarColor,
      titleSlug: schema.titles.slug,
      titleName: schema.titles.title,
      titleType: schema.titles.type,
    })
    .from(schema.notifications)
    .leftJoin(
      schema.profiles,
      eq(schema.notifications.actorId, schema.profiles.id)
    )
    .leftJoin(schema.titles, eq(schema.notifications.titleId, schema.titles.id))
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

  const notifications: NotificationItem[] = pageRows.map((r) => ({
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
    reviewId: r.reviewId,
    followId: r.followId,
  }));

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
      isRead: false,
    })
    .returning({ id: schema.notifications.id });

  return inserted?.id || null;
}
