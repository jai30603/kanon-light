import { z } from "zod";

export const startDirectConversationSchema = z
  .object({
    targetUserId: z.string().uuid("Invalid user ID"),
    firstMessage: z
      .string()
      .trim()
      .min(1, "Message cannot be empty")
      .max(2000, "Message cannot exceed 2,000 characters")
      .optional(),
    firstMessageBody: z
      .string()
      .trim()
      .min(1, "Message cannot be empty")
      .max(2000, "Message cannot exceed 2,000 characters")
      .optional(),
  })
  .refine((d) => Boolean(d.firstMessage || d.firstMessageBody), {
    message: "Message cannot be empty",
    path: ["firstMessage"],
  });

export const sendMessageSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID"),
  body: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(2000, "Message cannot exceed 2,000 characters"),
});

export const createGroupChatSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Group name is required")
    .max(60, "Group name cannot exceed 60 characters"),
  memberUserIds: z
    .array(z.string().uuid("Invalid member user ID"))
    .min(1, "Please select at least one member")
    .max(50, "Group chat maximum is 50 members"),
});

export const addGroupMemberSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID"),
  userId: z.string().uuid("Invalid user ID"),
});

export const removeGroupMemberSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID"),
  userId: z.string().uuid("Invalid user ID"),
});

export const leaveGroupChatSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID"),
});

export const markConversationReadSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID"),
});

export const blockUserSchema = z.union([
  z.string().uuid("Invalid user ID"),
  z.object({
    userId: z.string().uuid("Invalid user ID"),
  }),
  z.object({
    targetUserId: z.string().uuid("Invalid user ID"),
  }),
]);

export const unblockUserSchema = blockUserSchema;

export const sharePostToConversationSchema = z.object({
  postId: z.string().uuid("Invalid post ID"),
  conversationId: z.string().uuid("Invalid conversation ID"),
  caption: z
    .string()
    .trim()
    .max(2000, "Caption cannot exceed 2,000 characters")
    .optional()
    .nullable(),
});
