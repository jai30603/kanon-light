"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  markNotificationReadSchema,
  notificationsQuerySchema,
} from "@/lib/validation/notifications";
import {
  getNotifications,
  getUnreadNotificationsCount,
  NotificationsResult,
} from "./queries";
import { revalidatePath } from "next/cache";

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Fetch paginated notifications for the current authenticated user
 */
export async function getNotificationsAction(
  input: { cursor?: string | null; limit?: number } = {}
): Promise<ActionResult<NotificationsResult>> {
  try {
    const parsed = notificationsQuerySchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: "Invalid query parameters" };
    }

    const session = await getCurrentUser();
    if (!session) {
      return { success: false, error: "Authentication required" };
    }

    const result = await getNotifications({
      recipientId: session.user.id,
      cursor: parsed.data.cursor,
      limit: parsed.data.limit,
    });

    return { success: true, data: result };
  } catch (err) {
    console.error("getNotificationsAction error:", err);
    return { success: false, error: "Failed to fetch notifications" };
  }
}

/**
 * Mark a single notification as read
 */
export async function markNotificationAsReadAction(input: {
  notificationId: string;
}): Promise<ActionResult<{ success: boolean }>> {
  try {
    const parsed = markNotificationReadSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: "Invalid notification ID" };
    }

    const session = await getCurrentUser();
    if (!session) {
      return { success: false, error: "Authentication required" };
    }

    await db
      .update(schema.notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(schema.notifications.id, parsed.data.notificationId),
          eq(schema.notifications.recipientId, session.user.id)
        )
      );

    return { success: true, data: { success: true } };
  } catch (err) {
    console.error("markNotificationAsReadAction error:", err);
    return { success: false, error: "Failed to mark notification as read" };
  }
}

/**
 * Mark all unread notifications as read for current user
 */
export async function markAllNotificationsAsReadAction(): Promise<
  ActionResult<{ count: number }>
> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return { success: false, error: "Authentication required" };
    }

    const updated = await db
      .update(schema.notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(schema.notifications.recipientId, session.user.id),
          eq(schema.notifications.isRead, false)
        )
      )
      .returning({ id: schema.notifications.id });

    revalidatePath("/kanongram");
    revalidatePath("/feed");
    return { success: true, data: { count: updated.length } };
  } catch (err) {
    console.error("markAllNotificationsAsReadAction error:", err);
    return { success: false, error: "Failed to mark all as read" };
  }
}

/**
 * Get current unread notification count
 */
export async function getUnreadCountAction(): Promise<
  ActionResult<{ unreadCount: number }>
> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return { success: true, data: { unreadCount: 0 } };
    }

    const unreadCount = await getUnreadNotificationsCount(session.user.id);
    return { success: true, data: { unreadCount } };
  } catch (err) {
    console.error("getUnreadCountAction error:", err);
    return { success: false, error: "Failed to get unread count" };
  }
}
