import { z } from "zod";

export const createCommentSchema = z.object({
  targetType: z.enum(["review", "collection"]),
  targetId: z.string().uuid("Invalid target ID"),
  parentId: z.string().uuid("Invalid parent comment ID").optional().nullable(),
  body: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => val.length >= 1, "Comment cannot be empty")
    .refine((val) => val.length <= 500, "Comment cannot exceed 500 characters"),
  containsSpoilers: z.boolean().default(false),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const deleteCommentSchema = z.object({
  commentId: z.string().uuid("Invalid comment ID"),
});

export type DeleteCommentInput = z.infer<typeof deleteCommentSchema>;

export const toggleCommentsDisabledSchema = z.object({
  targetType: z.enum(["review", "collection"]),
  targetId: z.string().uuid("Invalid target ID"),
  disabled: z.boolean(),
});

export const toggleCommentsAdminLockedSchema = z.object({
  targetType: z.enum(["review", "collection"]),
  targetId: z.string().uuid("Invalid target ID"),
  locked: z.boolean(),
});

export const listCommentsSchema = z.object({
  targetType: z.enum(["review", "collection"]),
  targetId: z.string().uuid("Invalid target ID"),
  cursor: z.string().optional().nullable(),
  limit: z.coerce.number().min(1).max(50).default(20),
});

export const listRepliesSchema = z.object({
  parentId: z.string().uuid("Invalid parent comment ID"),
  cursor: z.string().optional().nullable(),
  limit: z.coerce.number().min(1).max(100).default(50),
});
