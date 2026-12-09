import { z } from "zod";

export const episodeNumberSchema = z.number().int().min(1).max(5000);

export const toggleCheckinSchema = z.object({
  titleId: z.string().uuid(),
  episode: episodeNumberSchema,
});

export const postEpisodeCommentSchema = z.object({
  titleId: z.string().uuid(),
  episode: episodeNumberSchema,
  body: z
    .string()
    .trim()
    .min(1, "Write something first.")
    .max(1000, "Keep it under 1000 characters."),
  parentId: z.string().uuid().nullable().optional(),
});

export const deleteEpisodeCommentSchema = z.object({
  commentId: z.string().uuid(),
});
