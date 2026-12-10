import { z } from "zod";

const uuid = z.string().uuid();

export const createClubSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Use at least 3 characters for the name.")
    .max(60, "Keep the name under 60 characters."),
  description: z
    .string()
    .trim()
    .max(300, "Keep the description under 300 characters.")
    .default(""),
  rules: z
    .array(
      z.string().trim().min(1).max(140, "Keep each rule under 140 characters.")
    )
    .max(10, "Add at most 10 rules.")
    .default([]),
  topicTitleId: uuid.nullable().optional(),
});
export type CreateClubInput = z.input<typeof createClubSchema>;

export const clubIdSchema = z.object({ clubId: uuid });
export const clubPostIdSchema = z.object({ postId: uuid });
export const clubReplyIdSchema = z.object({ replyId: uuid });

export const createClubPostSchema = z.object({
  clubId: uuid,
  body: z
    .string()
    .trim()
    .min(1, "Write something first.")
    .max(2000, "Keep posts under 2000 characters."),
  isSpoiler: z.boolean().default(false),
  titleId: uuid.nullable().optional(),
});
export type CreateClubPostInput = z.input<typeof createClubPostSchema>;

export const createClubReplySchema = z.object({
  postId: uuid,
  body: z
    .string()
    .trim()
    .min(1, "Write something first.")
    .max(1000, "Keep replies under 1000 characters."),
});

export const setClubRoleSchema = z.object({
  clubId: uuid,
  userId: uuid,
  role: z.enum(["moderator", "member"]),
});
