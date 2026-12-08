import { z } from "zod";

export const verdictLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

export const rateTitleSchema = z.object({
  titleId: z.string().uuid("Invalid title ID"),
  verdict: verdictLevelSchema,
});

export const removeRatingSchema = z.object({
  titleId: z.string().uuid("Invalid title ID"),
});

export const libraryStatusEnum = z
  .enum(["watching", "reading", "completed", "plan_to", "on_hold", "dropped"])
  .transform((val) => (val === "reading" ? ("watching" as const) : val));

export const setLibraryStatusSchema = z.object({
  titleId: z.string().uuid("Invalid title ID"),
  status: libraryStatusEnum,
  progress: z.number().int().min(0).optional().nullable(),
});

export const removeFromLibrarySchema = z.object({
  titleId: z.string().uuid("Invalid title ID"),
});

export const createReviewSchema = z.object({
  titleId: z.string().uuid("Invalid title ID"),
  body: z
    .string()
    .trim()
    .min(1, "Review body cannot be empty")
    .max(2000, "Review cannot exceed 2000 characters"),
  containsSpoilers: z.boolean().default(false),
  verdict: verdictLevelSchema.optional(),
  shareToFeed: z.boolean().default(true).optional(),
});

export const shareReviewToFeedSchema = z.object({
  reviewId: z.string().uuid("Invalid review ID"),
});

export const deleteReviewSchema = z.object({
  reviewId: z.string().uuid("Invalid review ID"),
});

export const toggleReviewLikeSchema = z.object({
  reviewId: z.string().uuid("Invalid review ID"),
});
