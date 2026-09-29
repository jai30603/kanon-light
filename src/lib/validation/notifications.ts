import { z } from "zod";

export const markNotificationReadSchema = z.object({
  notificationId: z.string().uuid("Invalid notification ID"),
});

export const notificationsQuerySchema = z.object({
  cursor: z.string().optional().nullable(),
  limit: z.number().int().min(1).max(50).default(20),
});
