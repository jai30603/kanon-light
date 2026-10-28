"use server";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { requireActiveUser } from "@/lib/auth/active-user";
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
import { logger } from "@/lib/logger";

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: "unauthenticated" | "suspended";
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

    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }

    const result = await getNotifications({
      recipientId: guard.user.user.id,
      cursor: parsed.data.cursor,
      limit: parsed.data.limit,
    });

    return { success: true, data: result };
  } catch (err) {
    logger.error("getNotificationsAction error", err);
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

    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }

    await db
      .update(schema.notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(schema.notifications.id, parsed.data.notificationId),
          eq(schema.notifications.recipientId, guard.user.user.id)
        )
      );

    return { success: true, data: { success: true } };
  } catch (err) {
    logger.error("markNotificationAsReadAction error", err);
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
    const guard = await requireActiveUser();
    if (!guard.ok) {
      return { success: false, error: guard.error, code: guard.code };
    }

    const updated = await db
      .update(schema.notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(schema.notifications.recipientId, guard.user.user.id),
          eq(schema.notifications.isRead, false)
        )
      )
      .returning({ id: schema.notifications.id });

    revalidatePath("/kanongram");
    revalidatePath("/feed");
    return { success: true, data: { count: updated.length } };
  } catch (err) {
    logger.error("markAllNotificationsAsReadAction error", err);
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
    const guard = await requireActiveUser();
    if (!guard.ok) {
      if (guard.code === "suspended") {
        return { success: false, error: guard.error, code: "suspended" };
      }
      return { success: true, data: { unreadCount: 0 } };
    }

    const unreadCount = await getUnreadNotificationsCount(guard.user.user.id);
    return { success: true, data: { unreadCount } };
  } catch (err) {
    logger.error("getUnreadCountAction error", err);
    return { success: false, error: "Failed to get unread count" };
  }
}
