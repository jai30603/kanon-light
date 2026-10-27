import { z } from "zod";

export const createCommentSchema = z.object({
  targetType: z.enum(["review", "collection"]),
  targetId: z.string().uuid("Invalid target ID"),
  parentId: z.string().uuid("Invalid parent comment ID").optional().nullable(),
  replyToCommentId: z
    .string()
    .uuid("Invalid replied-to comment ID")
    .optional()
    .nullable(),
  body: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => val.length >= 1, "Comment cannot be empty")
    .refine((val) => val.length <= 500, "Comment cannot exceed 500 characters"),
  containsSpoilers: z.boolean().default(false),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const loadCommentContextSchema = z.object({
  targetType: z.enum(["review", "collection"]),
  targetId: z.string().uuid("Invalid target ID"),
  commentId: z.string().uuid("Invalid comment ID"),
});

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
  limit: z.preprocess((val) => {
    if (val === undefined || val === null || val === "") return 20;
    const num = Number(val);
    if (isNaN(num)) return 20;
    return Math.min(50, Math.max(1, Math.floor(num)));
  }, z.number().int().min(1).max(50)),
});

export const listRepliesSchema = z.object({
  parentId: z.string().uuid("Invalid parent comment ID"),
  cursor: z.string().optional().nullable(),
  limit: z.preprocess((val) => {
    if (val === undefined || val === null || val === "") return 50;
    const num = Number(val);
    if (isNaN(num)) return 50;
    return Math.min(100, Math.max(1, Math.floor(num)));
  }, z.number().int().min(1).max(100)),
});
